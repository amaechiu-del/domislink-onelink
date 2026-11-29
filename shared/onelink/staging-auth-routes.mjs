import { ApplicationRegistry } from './application-registry.mjs';
import { createAuthorizationRequest } from './oidc-contract.mjs';
import { completeCallback } from './server-callback.mjs';
import { consumeTransaction, sessionCookie } from './d1-auth.mjs';
import { verifyIdToken } from './verify-id-token.mjs';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const response=(status,body,headers={})=>new Response(body,{status,headers:{'cache-control':'no-store','referrer-policy':'no-referrer',...headers}});
function cookie(req,name){const matches=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));const v=matches.length===1?matches[0].slice(name.length+1):'';return /^[a-f0-9]{64}$/.test(v)?v:null;}
export function createStagingAuth({db,issuer,redirectUri,clientId,fetcher=fetch,clock=Date.now}) {
 const redirect=new URL(redirectUri), idp=new URL(issuer);
 if(!/^domislink-onelink-staging\.[a-z0-9-]+\.workers\.dev$/.test(redirect.hostname)||redirect.protocol!=='https:'||redirect.pathname!=='/api/auth/callback'||redirect.href!==redirect.origin+redirect.pathname||!/^domislink-sso-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(idp.hostname)||issuer!==idp.origin||idp.protocol!=='https:'||!/^dl_[A-Za-z0-9_-]+$/.test(clientId))throw new Error('Invalid staging contract');
 const scopes=['openid','profile','email'];
 const registry=new ApplicationRegistry([{clientId,owner:'OneLink',redirectUris:[redirectUri],allowedScopes:scopes,enabled:true}]);
 async function remote(path,options={}){const res=await fetcher(issuer+path,{...options,redirect:'error'});if(!res.ok)throw new Error('Issuer request failed');return res.json();}
 async function discovery(){const d=await remote('/.well-known/openid-configuration');if(d.issuer!==issuer)throw new Error('Issuer mismatch');for(const k of ['authorization_endpoint','token_endpoint','jwks_uri']){const u=new URL(d[k]);if(u.origin!==issuer||u.username||u.password||u.hash||u.search)throw new Error('Untrusted endpoint');}return d;}
 return async function handle(req){
  const url=new URL(req.url);if(url.origin!==redirect.origin)return response(404,'Not found');
  try {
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
    const res=response(303,null,{location:'/api/auth/session','set-cookie':sessionCookie(token)});res.headers.append('set-cookie','__Host-onelink-tx=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');return res;
   }
   if(req.method==='POST'&&url.pathname==='/api/auth/logout'){
    if(req.headers.get('origin')!==redirect.origin)return response(403,'Forbidden');
    const token=cookie(req,'__Host-onelink');
    if(token)await db.prepare('DELETE FROM onelink_sessions WHERE token_hash=?').bind(await hash(token)).run();
    return response(204,null,{'set-cookie':'__Host-onelink=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'});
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
