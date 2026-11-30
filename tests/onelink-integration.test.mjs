import test from 'node:test';
import assert from 'node:assert/strict';
import { ApplicationRegistry, validateClient } from '../shared/onelink/application-registry.mjs';
import { createAuthorizationRequest, validateAuthorizationCallback, pkceChallenge } from '../shared/onelink/oidc-contract.mjs';
const approved = { clientId:'domislink-church', owner:'Church', redirectUris:['https://church.domislink.com/auth/callback'], allowedScopes:['openid','profile'], enabled:true };
test('registry rejects insecure, wildcard and duplicate redirect URLs', () => {
 for (const uri of ['http://church.domislink.com/cb','https://*.domislink.com/cb','https://church.domislink.com/cb#frag']) {
  assert.throws(() => validateClient({...approved,redirectUris:[uri]}));
 }
 assert.throws(() => validateClient({...approved,redirectUris:[approved.redirectUris[0],approved.redirectUris[0]]}));
});
test('unknown and disabled clients fail closed', () => {
 const registry = new ApplicationRegistry([{...approved,enabled:false}]);
 assert.throws(() => registry.authorize({clientId:approved.clientId,redirectUri:approved.redirectUris[0],requestedScopes:['openid']}));
 assert.throws(() => registry.authorize({clientId:'unknown',redirectUri:approved.redirectUris[0],requestedScopes:['openid']}));
});
test('registry enforces exact redirect and approved scopes', () => {
 const registry = new ApplicationRegistry([approved]);
 assert.throws(() => registry.authorize({clientId:approved.clientId,redirectUri:'https://evil.example/cb',requestedScopes:['openid']}));
 assert.throws(() => registry.authorize({clientId:approved.clientId,redirectUri:approved.redirectUris[0],requestedScopes:['openid','email']}));
 assert.equal(registry.authorize({clientId:approved.clientId,redirectUri:approved.redirectUris[0],requestedScopes:['openid']}).clientId,approved.clientId);
});
test('PKCE challenge matches RFC 7636 sample', async () => {
 assert.equal(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});
test('authorization request uses S256, random state and nonce', async () => {
 const registry = new ApplicationRegistry([approved]);
 const request = await createAuthorizationRequest({registry,clientId:approved.clientId,redirectUri:approved.redirectUris[0],issuer:'https://sso.domislink.com',scopes:['openid']});
 const url = new URL(request.authorizationUrl);
 assert.equal(url.origin,'https://sso.domislink.com');
 assert.equal(url.searchParams.get('response_type'),'code');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.equal(url.searchParams.get('code_challenge'),await pkceChallenge(request.verifier));
 assert.notEqual(request.state,request.nonce);
 assert.deepEqual(validateAuthorizationCallback('https://church.domislink.com/auth/callback?code=abc&state='+request.state,request.state),{code:'abc'});
 assert.throws(()=>validateAuthorizationCallback('https://church.domislink.com/auth/callback?code=abc&state=wrong',request.state));
});


import { completeCallback } from '../shared/onelink/server-callback.mjs';
test('server callback rejects replay, wrong session, redirect and identity nonce', async () => {
 const redirectUri='https://example.test/callback', issuer='https://issuer.example.test', clientId='dl_registry';
 const tx={state:'state',nonce:'nonce',clientId,issuer,redirectUri,expiresAt:200000,verifier:'a'.repeat(43)};
 let available=true, exchanges=0;
 const args={redirectUri,issuer,clientId,sessionId:'session',now:100000,callbackUrl:redirectUri+'?code=abc&state=state',
 consume:async ({sessionId,state})=>{if(!available||sessionId!=='session'||state!=='state')return null;available=false;return tx;},
 exchange:async()=>{exchanges++;return {id_token:'signed'};},
 verifyIdToken:async()=>({iss:issuer,aud:clientId,sub:'subject',nonce:'nonce',exp:200})};
 await assert.rejects(completeCallback({...args,callbackUrl:'https://evil.test/callback?code=abc&state=state'}));
 await assert.rejects(completeCallback({...args,sessionId:'wrong'}));
 assert.equal(exchanges,0);
 assert.equal((await completeCallback(args)).subject,'subject');
 await assert.rejects(completeCallback(args));
 assert.equal(exchanges,1);
 available=true;
 await assert.rejects(completeCallback({...args,verifyIdToken:async()=>({iss:issuer,aud:clientId,sub:'subject',nonce:'wrong',exp:200})}));
});


import { verifyIdToken } from '../shared/onelink/verify-id-token.mjs';
import { sessionCookie, consumeTransaction, registerStagingClient } from '../shared/onelink/d1-auth.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
test('real RSA signature and nonce verification',async()=>{
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test';
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const h=enc({alg:'RS256',kid:'test'}),p=enc({iss:'https://issuer.test',aud:'dl_test',nonce:'n',sub:'s',iat:100,exp:200});
 const sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url');
 const token=h+'.'+p+'.'+sig,ctx={issuer:'https://issuer.test',audience:'dl_test',nonce:'n',now:150000,jwks:{keys:[jwk]}};
 assert.equal((await verifyIdToken(token,ctx)).sub,'s');
 await assert.rejects(verifyIdToken(token,{...ctx,nonce:'wrong'}));
 await assert.rejects(verifyIdToken(h+'.'+enc({sub:'forged'})+'.'+sig,ctx));
 await assert.rejects(verifyIdToken(token,{...ctx,now:201000}));
});
test('atomic SQL consumption and conflict-safe registration',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../shared/onelink/d1-auth-schema.sql',import.meta.url),'utf8'));
 sql.exec('CREATE TABLE sso_clients(client_id TEXT PRIMARY KEY,client_name TEXT,redirect_uris TEXT,allowed_scopes TEXT,enabled INTEGER,created_at TEXT)');
 const db={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)})})};
 sql.prepare('INSERT INTO onelink_transactions(session_id,state,payload) VALUES(?,?,?)').run('session','state','{"nonce":"n"}');
 assert.equal(await consumeTransaction(db,{sessionId:'wrong',state:'state'}),null);
 assert.deepEqual(await consumeTransaction(db,{sessionId:'session',state:'state'}),{nonce:'n'});
 assert.equal(await consumeTransaction(db,{sessionId:'session',state:'state'}),null);
 const origin='https://domislink-onelink-staging.example.workers.dev',uri=origin+'/callback';
 const args={clientId:'dl_test',redirectUri:uri,approvedRedirect:uri,approvedOrigin:origin,scopes:['openid','profile','email']};
 await registerStagingClient(db,args);await registerStagingClient(db,args);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM sso_clients').get().n,1);
 await assert.rejects(registerStagingClient(db,{...args,redirectUri:origin+'/other',approvedRedirect:origin+'/other'}));
 await assert.rejects(registerStagingClient(db,{...args,scopes:['openid','services:write']}));
 assert.equal(sql.prepare('SELECT redirect_uris FROM sso_clients').get().redirect_uris,JSON.stringify([uri]));
 sql.close();
});
test('session cookie uses host-only security flags',()=>{
 assert.match(sessionCookie('a'.repeat(43)),/^__Host-onelink=.*; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600$/);
 assert.throws(()=>sessionCookie('bad; Domain=example.test'));
});

import { createStagingAuth } from '../shared/onelink/staging-auth-routes.mjs';
test('staging route rejects production configuration and foreign discovery',async()=>{
 const origin='https://domislink-onelink-staging.example.workers.dev',issuer='https://domislink-sso-registry-staging.example.workers.dev';
 const opts={db:{},issuer,redirectUri:origin+'/api/auth/callback',clientId:'dl_registry',fetcher:async()=>Response.json({issuer,authorization_endpoint:'https://evil.test/authorize',token_endpoint:issuer+'/token',jwks_uri:issuer+'/jwks'})};
 assert.throws(()=>createStagingAuth({...opts,issuer:'https://sso.domislink.com'}));
 const handle=createStagingAuth(opts);
 assert.equal((await handle(new Request(origin+'/api/auth/login'))).status,400);
 assert.equal((await handle(new Request(origin+'/api/auth/callback?code=x&state=y'))).status,400);
 assert.equal((await handle(new Request(origin+'/api/auth/session'))).status,401);
});


import stagingWorker from '../services/onelink-registry/src/staging-auth.mjs';
test('mounted staging worker revokes session and rejects cross-origin logout',async()=>{
 const origin='https://domislink-onelink-staging.example.workers.dev',issuer='https://domislink-sso-registry-staging.example.workers.dev';
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../shared/onelink/d1-auth-schema.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)})})};
 const token='a'.repeat(64),digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
 sql.prepare('INSERT INTO onelink_sessions VALUES(?,?,?)').run(digest,'subject',Date.now()+60000);
 const env={DEPLOYMENT_ENV:'staging',AUTH_DB:db,OIDC_ISSUER:issuer,OIDC_REDIRECT_URI:origin+'/api/auth/callback',OIDC_CLIENT_ID:'dl_registry'};
 const headers={cookie:'__Host-onelink='+token};
 const call=(path,init)=>stagingWorker.fetch(new Request(origin+path,init),env);
 assert.equal((await call('/api/auth/session',{headers})).status,200);
 assert.equal((await call('/api/auth/logout',{method:'POST',headers:{...headers,origin:'https://evil.test'}})).status,403);
 assert.equal((await call('/api/auth/session',{headers})).status,200);
 const logout=await call('/api/auth/logout',{method:'POST',headers:{...headers,origin}});
 assert.equal(logout.status,204);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await call('/api/auth/session',{headers})).status,401);
 assert.equal((await stagingWorker.fetch(new Request(origin+'/api/auth/session'),{...env,DEPLOYMENT_ENV:'production'})).status,503);
 sql.close();
});

test('E04-D: mounted login callback verifies PKCE and signed nonce, rejects replay',async()=>{
 const origin='https://domislink-onelink-staging.example.workers.dev',issuer='https://domislink-sso-registry-staging.example.workers.dev',clientId='dl_registry',redirectUri=origin+'/api/auth/callback';
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../shared/onelink/d1-auth-schema.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)})})};
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='fixture';
 const now=Date.now(),sec=Math.floor(now/1000);let auth,exchanges=0;
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const fetcher=async(url,opts)=>{
  if(url===issuer+'/.well-known/openid-configuration')return Response.json({issuer,authorization_endpoint:issuer+'/oauth/authorize',token_endpoint:issuer+'/oauth/token',jwks_uri:issuer+'/jwks'});
  if(url===issuer+'/jwks')return Response.json({keys:[jwk]});
  assert.equal(url,issuer+'/oauth/token');exchanges++;
  assert.equal(opts.body.get('code'),'fixture-code');
  assert.equal(opts.body.get('redirect_uri'),redirectUri);
  assert.equal(await pkceChallenge(opts.body.get('code_verifier')),auth.searchParams.get('code_challenge'));
  const h=enc({alg:'RS256',kid:'fixture'}),p=enc({iss:issuer,aud:clientId,sub:'fixture-subject',nonce:auth.searchParams.get('nonce'),iat:sec,exp:sec+300});
  const sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url');
  return Response.json({id_token:h+'.'+p+'.'+sig});
 };
 try{
  const handle=createStagingAuth({db,issuer,redirectUri,clientId,fetcher,clock:()=>now});
  const login=await handle(new Request(origin+'/api/auth/login'));assert.equal(login.status,302);
  auth=new URL(login.headers.get('location'));assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const callback=redirectUri+'?code=fixture-code&state='+auth.searchParams.get('state');
  assert.equal((await handle(new Request(callback))).status,400);
  const res=await handle(new Request(callback,{headers:{cookie}}));assert.equal(res.status,303);
  const session=res.headers.getSetCookie()[0].split(';')[0];
  const who=await handle(new Request(origin+'/api/auth/session',{headers:{cookie:session}}));
  assert.equal(who.status,200);assert.deepEqual(await who.json(),{subject:'fixture-subject'});
  assert.equal((await handle(new Request(callback,{headers:{cookie}}))).status,400);
  assert.equal(exchanges,1);
 }finally{sql.close();}
});

import {tokenVault,registryRequest} from '../shared/onelink/registry-server.mjs';
test('Registry vault binds encrypted tokens to the session',async()=>{
 const vault=await tokenVault(crypto.getRandomValues(new Uint8Array(32)));
 const tokens={access_token:'reader-secret',refresh_token:'refresh-secret'};
 const sealed=await vault.seal('session-a',tokens);
 assert.ok(!sealed.includes(tokens.access_token)&&!sealed.includes(tokens.refresh_token));
 assert.deepEqual(await vault.open('session-a',sealed),tokens);
 await assert.rejects(()=>vault.open('session-b',sealed));
});
test('Registry client forwards only allowed operations and preserves server authorization',async()=>{
 const origin='https://domislink-services-registry-staging.example.workers.dev';
 const fetcher=async(url,opts)=>{assert.equal(opts.redirect,'manual');return new Response(null,{status:opts.method==='POST'&&opts.headers.authorization!=='Bearer admin'?403:200});};
 const request=(accessToken,method,path)=>registryRequest({origin,accessToken,method,path,fetcher});
 assert.equal((await request('reader','GET','/v1/services')).status,200);
 assert.equal((await request('reader','POST','/v1/services')).status,403);
 assert.equal((await request('admin','POST','/v1/services')).status,200);
 assert.equal((await request('reader','GET','/v1/capabilities')).status,200);
 await assert.rejects(()=>request('admin','POST','/v1/capabilities'));
 await assert.rejects(registryRequest({
   origin,accessToken:'reader',method:'GET',path:'/v1/capabilities',
   fetcher:async()=>Response.redirect('https://different.example/')
 }),/Unexpected Registry redirect/);
 await assert.rejects(()=>request('admin','GET','//evil.example'));
 await assert.rejects(()=>registryRequest({origin:'https://registry.domislink.com',accessToken:'admin',method:'GET',path:'/v1/services',fetcher}));
});

import {rotateRegistryCredentials} from '../shared/onelink/registry-server.mjs';
test('refresh rotation permits only one exchange and fails closed on ambiguity',async()=>{
 const {DatabaseSync:Sqlite}=await import('node:sqlite');
 const sql=new Sqlite(':memory:');
 sql.exec('CREATE TABLE onelink_registry_tokens(session_hash TEXT PRIMARY KEY,sealed TEXT)');
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a)})})};
 const vault=await tokenVault(crypto.getRandomValues(new Uint8Array(32)));
 const session='fixture',sealed=await vault.seal(session,{access_token:'old',refresh_token:'old-refresh'});
 sql.prepare('INSERT INTO onelink_registry_tokens VALUES(?,?)').run(session,sealed);
 let calls=0;
 const exchange=async()=>{calls++;return {access_token:'new',refresh_token:'new-refresh'};};
 const results=await Promise.all([1,2].map(()=>rotateRegistryCredentials({db,session,sealed,vault,exchange})));
 assert.equal(calls,1);assert.equal(results.filter(Boolean).length,1);
 const current=sql.prepare('SELECT sealed FROM onelink_registry_tokens').get().sealed;
 assert.equal((await vault.open(session,current)).refresh_token,'new-refresh');
 assert.equal(await rotateRegistryCredentials({db,session,sealed:current,vault,exchange:async()=>{throw Error('network');}}),null);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_registry_tokens').get().n,0);
 sql.close();
});

import {revocationRecovery} from '../shared/onelink/revocation-recovery.mjs';
test('encrypted recovery backs off, caps attempts and removes confirmed records',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../shared/onelink/revocation-recovery-schema.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a),all:async()=>({results:sql.prepare(q).all(...a)})})})};
 const vault=await tokenVault(crypto.getRandomValues(new Uint8Array(32)));
 let now=1000,calls=0,ok=false;
 const credentials={access_token:'secret-access',refresh_token:'secret-refresh'};
 const recovery=revocationRecovery({db,vault,clock:()=>now,revoke:async c=>{assert.deepEqual(c,credentials);calls++;return ok;}});
 const id=await recovery.enqueue(credentials);
 assert.ok(!sql.prepare('SELECT sealed FROM onelink_revocations').get().sealed.includes('secret'));
 await recovery.drain();await recovery.drain();assert.equal(calls,1);
 for(let i=1;i<5;i++){now+=60000*2**(i-1);await recovery.drain();}
 now+=9999999;await recovery.drain();assert.equal(calls,5);
 assert.equal(sql.prepare('SELECT attempts FROM onelink_revocations WHERE id=?').get(id).attempts,5);
 ok=true;const second=await recovery.enqueue(credentials);await recovery.drain();
 assert.equal(sql.prepare('SELECT id FROM onelink_revocations WHERE id=?').get(second),undefined);
 sql.close();
});

test('mounted authorization and atomic logout rollback',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const file of ['d1-auth-schema.sql','registry-token-schema.sql','revocation-recovery-schema.sql'])sql.exec(readFileSync(new URL('../shared/onelink/'+file,import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a),all:async()=>({results:sql.prepare(q).all(...a)})})}),batch:async statements=>{sql.exec('BEGIN');try{for(const st of statements)await st.run();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const origin='https://domislink-onelink-staging.example.workers.dev',issuer='https://domislink-sso-registry-staging.example.workers.dev',registryOrigin='https://domislink-services-registry-staging.example.workers.dev';
 const vault=await tokenVault(crypto.getRandomValues(new Uint8Array(32)));
 const token='a'.repeat(64),session=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
 sql.prepare('INSERT INTO onelink_sessions VALUES(?,?,?)').run(session,'fixture',Date.now()+60000);
 const set=async role=>sql.prepare('INSERT OR REPLACE INTO onelink_registry_tokens VALUES(?,?)').run(session,await vault.seal(session,{access_token:role,refresh_token:'refresh'}));
 await set('reader');
 const handle=createStagingAuth({db,issuer,redirectUri:origin+'/api/auth/callback',clientId:'dl_fixture',vault,registryOrigin,fetcher:async(url,opts)=>new Response(null,{status:url.endsWith('/oauth/revoke')?503:opts.method==='POST'&&opts.headers.authorization!=='Bearer admin'?403:200})});
 const call=(path,method='GET')=>handle(new Request(origin+path,{method,headers:{cookie:'__Host-onelink='+token,origin},body:method==='POST'&&path.includes('/registry/')?'{}':undefined}));
 assert.equal((await call('/api/registry/services')).status,200);
 assert.equal((await call('/api/registry/services','POST')).status,403);
 await set('admin');assert.equal((await call('/api/registry/services','POST')).status,200);
 sql.exec("CREATE TRIGGER fail_logout BEFORE DELETE ON onelink_sessions BEGIN SELECT RAISE(ABORT,'fixture'); END;");
 assert.equal((await call('/api/auth/logout','POST')).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_registry_tokens').get().n,1);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_revocations').get().n,0);
 sql.exec('DROP TRIGGER fail_logout');
 assert.equal((await call('/api/auth/logout','POST')).status,502);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_sessions').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_revocations').get().n,1);
 sql.close();
});
test('scheduled recovery ignores production and disabled staging',async()=>{
 await stagingWorker.scheduled({}, {DEPLOYMENT_ENV:'production',REVOCATION_RETRY_ENABLED:'true',AUTH_DB:{}});
 await stagingWorker.scheduled({}, {DEPLOYMENT_ENV:'staging',AUTH_DB:{}});
 await assert.rejects(()=>stagingWorker.scheduled({}, {DEPLOYMENT_ENV:'staging',REVOCATION_RETRY_ENABLED:'true',AUTH_DB:{}}));
});
test('logout winning refresh race invokes orphan cleanup',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('CREATE TABLE onelink_registry_tokens(session_hash TEXT PRIMARY KEY,sealed TEXT)');
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a)})})};
 const vault=await tokenVault(crypto.getRandomValues(new Uint8Array(32))),session='fixture',sealed=await vault.seal(session,{access_token:'old',refresh_token:'old-refresh'});
 sql.prepare('INSERT INTO onelink_registry_tokens VALUES(?,?)').run(session,sealed);
 const next={access_token:'new',refresh_token:'new-refresh'};let orphan;
 assert.equal(await rotateRegistryCredentials({db,session,sealed,vault,exchange:async()=>{sql.exec('DELETE FROM onelink_registry_tokens');return next;},revokeOrphan:async c=>{orphan=c;}}),null);
 assert.deepEqual(orphan,next);sql.close();
});

test('interrupted refresh preserves encrypted prior credentials until recovery handoff',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE onelink_registry_tokens(session_hash TEXT PRIMARY KEY,sealed TEXT)');
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a)})})};
 const vault=await tokenVault(new Uint8Array(32).fill(9)),session='fixture',old={access_token:'old-access',refresh_token:'old-refresh'},sealed=await vault.seal(session,old);
 sql.prepare('INSERT INTO onelink_registry_tokens VALUES(?,?)').run(session,sealed);
 await assert.rejects(()=>rotateRegistryCredentials({db,session,sealed,vault,exchange:async()=>{
  const marker=sql.prepare('SELECT sealed FROM onelink_registry_tokens').get().sealed;
  assert.equal(marker,'rotation:'+sealed);
  assert.deepEqual(await vault.open(session,marker.slice(9)),old);
  throw Error('uncertain exchange');
 },revokeOrphan:async()=>{throw Error('recovery unavailable');}}));
 assert.equal(sql.prepare('SELECT sealed FROM onelink_registry_tokens').get().sealed,'rotation:'+sealed);
 sql.close();
});
test('enabled staging scheduled recovery drains encrypted records',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../shared/onelink/revocation-recovery-schema.sql',import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a),run:async()=>sql.prepare(q).run(...a),all:async()=>({results:sql.prepare(q).all(...a)})})})};
 const vault=await tokenVault(new Uint8Array(32).fill(7));
 await revocationRecovery({db,vault,revoke:async()=>false}).enqueue({access_token:'fixture-access',refresh_token:'fixture-refresh'});
 const original=globalThis.fetch,calls=[];
 try{
 globalThis.fetch=async(url,opts)=>{calls.push([url,opts.body.get('token')]);return new Response(null,{status:200});};
 await stagingWorker.scheduled({}, {DEPLOYMENT_ENV:'staging',REVOCATION_RETRY_ENABLED:'true',AUTH_DB:db,REGISTRY_VAULT_KEY:'07'.repeat(32),OIDC_ISSUER:'https://domislink-sso-registry-staging.example.workers.dev',OIDC_CLIENT_ID:'dl_fixture'});
 assert.equal(calls.length,2);assert.deepEqual(calls.map(x=>x[1]),['fixture-refresh','fixture-access']);
 assert.equal(sql.prepare('SELECT count(*) n FROM onelink_revocations').get().n,0);
 }finally{globalThis.fetch=original;sql.close();}
});
