import { revocationRecovery } from './revocation-recovery.mjs';
import { ApplicationRegistry } from './application-registry.mjs';
import { createAuthorizationRequest } from './oidc-contract.mjs';
import { completeCallback } from './server-callback.mjs';
import { consumeTransaction, sessionCookie } from './d1-auth.mjs';
import { verifyIdToken } from './verify-id-token.mjs';
import { registryRequest, rotateRegistryCredentials } from './registry-server.mjs';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const response=(status,body,headers={})=>new Response(body,{status,headers:{'cache-control':'no-store','referrer-policy':'no-referrer',...headers}});
function cookie(req,name){const matches=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));const v=matches.length===1?matches[0].slice(name.length+1):'';return /^[a-f0-9]{64}$/.test(v)?v:null;}
export function createStagingAuth({db,issuer,redirectUri,clientId,fetcher=fetch,clock=Date.now,vault,registryOrigin}) {
 const redirect=new URL(redirectUri), idp=new URL(issuer);
 if(!/^domislink-onelink-staging\.[a-z0-9-]+\.workers\.dev$/.test(redirect.hostname)||redirect.protocol!=='https:'||redirect.pathname!=='/api/auth/callback'||redirect.href!==redirect.origin+redirect.pathname||!/^domislink-sso-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(idp.hostname)||issuer!==idp.origin||idp.protocol!=='https:'||!/^dl_[A-Za-z0-9_-]+$/.test(clientId))throw new Error('Invalid staging contract');
 if(Boolean(vault)!==Boolean(registryOrigin))throw new Error('Incomplete Registry configuration');
 const scopes=['openid','profile','email'];
 const registry=new ApplicationRegistry([{clientId,owner:'OneLink',redirectUris:[redirectUri],allowedScopes:scopes,enabled:true}]);
 async function remote(path,options={}){const res=await fetcher(issuer+path,{...options,redirect:'manual'});if(!res.ok)throw new Error('Issuer request failed');return res.json();}
 async function discovery(){const d=await remote('/.well-known/openid-configuration');if(d.issuer!==issuer)throw new Error('Issuer mismatch');for(const k of ['authorization_endpoint','token_endpoint','jwks_uri']){const u=new URL(d[k]);if(u.origin!==issuer||u.username||u.password||u.hash||u.search)throw new Error('Untrusted endpoint');}return d;}
 async function revokeCredentials(credentials){
  let ok=true;
  for(const kind of ['refresh_token','access_token']){
   try{
    const reply=await fetcher(issuer+'/oauth/revoke',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,token:credentials[kind],token_type_hint:kind})});
    if(!reply.ok)ok=false;
   }catch{ok=false;}
  }
  return ok;
 }
 const recovery=vault?revocationRecovery({db,vault,revoke:revokeCredentials,clock}):null;
 async function revokeDurably(credentials){
  const id=await recovery.enqueue(credentials);
  await recovery.drain();
  return !await db.prepare('SELECT id FROM onelink_revocations WHERE id=?').bind(id).first();
 }
 return async function handle(req){
  const url=new URL(req.url);if(url.origin!==redirect.origin)return response(404,'Not found');
  try {
   if(url.pathname==='/api/auth/recovery'){
    if(req.method!=='GET'&&req.method!=='HEAD')return response(405,'Method not allowed',{allow:'GET, HEAD'});
    return response(303,null,{location:new URL('/forgot-password',idp).href});
   }
   if(req.method==='GET'&&url.pathname==='/api/auth/login'){
    const d=await discovery(), tx=await createAuthorizationRequest({registry,clientId,redirectUri,issuer,scopes});
    const auth=new URL(d.authorization_endpoint);auth.search=new URL(tx.authorizationUrl).search;
    const browser=random(), now=clock();
    await db.prepare('DELETE FROM onelink_transactions WHERE expires_at<=?').bind(now).run();
    await db.prepare('INSERT INTO onelink_transactions(session_id,state,payload,expires_at) VALUES(?,?,?,?)').bind(await hash(browser),tx.state,JSON.stringify({...tx,clientId,redirectUri,issuer,expiresAt:now+300000}),now+300000).run();
    return response(302,null,{location:auth.href,'set-cookie':'__Host-onelink-tx='+browser+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=300'});
   }
   if(req.method==='GET'&&url.pathname===redirect.pathname){
    const browser=cookie(req,'__Host-onelink-tx');if(!browser)return response(400,'Invalid transaction');
    const d=await discovery();
    const result=await completeCallback({callbackUrl:req.url,redirectUri,clientId,issuer,sessionId:await hash(browser),now:clock(),consume:x=>consumeTransaction(db,x),exchange:async x=>remote(new URL(d.token_endpoint).pathname,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code:x.code,client_id:x.clientId,redirect_uri:x.redirectUri,code_verifier:x.verifier})}),verifyIdToken:async(t,c)=>verifyIdToken(t,{...c,jwks:await remote(new URL(d.jwks_uri).pathname),now:clock()})});
    const token=random(), now=clock();
    await db.prepare('DELETE FROM onelink_sessions WHERE expires_at<=?').bind(now).run();
    await db.prepare('INSERT INTO onelink_sessions(token_hash,subject,expires_at) VALUES(?,?,?)').bind(await hash(token),result.subject,now+3600000).run();
    if(vault){
      const session=await hash(token);
      try {await db.prepare('INSERT INTO onelink_registry_tokens(session_hash,sealed) VALUES(?,?)').bind(session,await vault.seal(session,result.tokens)).run();}
      catch(e){await db.prepare('DELETE FROM onelink_sessions WHERE token_hash=?').bind(session).run();throw e;}
    }
    const res=response(303,null,{location:'/api/auth/session','set-cookie':sessionCookie(token)});res.headers.append('set-cookie','__Host-onelink-tx=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');return res;
   }
   if(vault&&url.pathname.startsWith('/api/registry/')){
    if(req.method==='POST'&&req.headers.get('origin')!==redirect.origin)return response(403,'Forbidden');
    const token=cookie(req,'__Host-onelink');if(!token)return response(401,'Unauthorized');
    const session=await hash(token);
    const row=await db.prepare('SELECT t.sealed FROM onelink_registry_tokens t JOIN onelink_sessions s ON s.token_hash=t.session_hash WHERE s.token_hash=? AND s.expires_at>?').bind(session,clock()).first();
    if(!row)return response(401,'Unauthorized');
    if(row.sealed==='rotation-in-progress'||row.sealed.startsWith('rotation:'))return response(409,'Refresh in progress');
    const credentials=await vault.open(session,row.sealed);
    const body=req.method==='POST'?await req.json():undefined;
    const call=accessToken=>registryRequest({origin:registryOrigin,accessToken,method:req.method,path:url.pathname.replace('/api/registry/','/v1/'),filters:url.searchParams,body,fetcher});
    let result=await call(credentials.access_token);
    if(result.status===401){
      const d=await discovery();
      const next=await rotateRegistryCredentials({db,session,sealed:row.sealed,vault,revokeOrphan:async credentials=>{await revokeDurably(credentials);},exchange:refresh_token=>remote(new URL(d.token_endpoint).pathname,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:clientId,refresh_token})})});
      if(!next)return response(401,'Reauthentication required');
      // Retry only safe reads; mutations require a new explicit request.
      if(req.method==='GET')result=await call(next.access_token);
    }
    return response(result.status,await result.text(),{'content-type':'application/json'});
   }
   if(req.method==='POST'&&url.pathname==='/api/auth/logout'){
    if(req.headers.get('origin')!==redirect.origin)return response(403,'Forbidden');
    const token=cookie(req,'__Host-onelink');
    let revoked=true;
    if(token&&vault){
      const session=await hash(token);
      // Atomically transfer the encrypted record before deleting the session.
      // Preserve the original AAD by using a session-prefixed recovery ID.
      const id='session:'+session;
      await db.batch([
        db.prepare("INSERT OR IGNORE INTO onelink_revocations(id,sealed,attempts,due_at) SELECT ?,CASE WHEN sealed LIKE 'rotation:%' THEN substr(sealed,10) ELSE sealed END,0,? FROM onelink_registry_tokens WHERE session_hash=? AND sealed<>'rotation-in-progress'").bind(id,clock(),session),
        db.prepare('DELETE FROM onelink_registry_tokens WHERE session_hash=?').bind(session),
        db.prepare('DELETE FROM onelink_sessions WHERE token_hash=?').bind(session)
      ]);
      try{await recovery.drain();revoked=!await db.prepare('SELECT id FROM onelink_revocations WHERE id=?').bind(id).first();}catch{revoked=false;}
    }
    if(token&&!vault)await db.prepare('DELETE FROM onelink_sessions WHERE token_hash=?').bind(await hash(token)).run();
    return response(revoked?204:502,revoked?null:'Local session closed; gateway revocation unconfirmed',{'set-cookie':'__Host-onelink=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'});
   }
   if(req.method==='GET'&&url.pathname==='/api/auth/session'){
    const token=cookie(req,'__Host-onelink');if(!token)return response(401,'Unauthorized');
    const row=await db.prepare('SELECT subject FROM onelink_sessions WHERE token_hash=? AND expires_at>?').bind(await hash(token),clock()).first();
    return row?response(200,JSON.stringify({subject:row.subject}),{'content-type':'application/json'}):response(401,'Unauthorized');
   }
   return response(404,'Not found');
  }catch{return response(400,'Authentication failed');}
 };
}
