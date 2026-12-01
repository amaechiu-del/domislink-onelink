import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {getPlatformProxy} from 'wrangler';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createStagingAuth} from '../shared/onelink/staging-auth-routes.mjs';
import {tokenVault} from '../shared/onelink/registry-server.mjs';
test('pinned Registry Worker enforces signed roles and records one audit',async t=>{
 const root=new URL('../registry-fixture/',import.meta.url);
 assert.equal(execFileSync('git',['-C',fileURLToPath(root),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),'a6e887e59cb6077b4dc7650c231dda07ec19f3fe');
 const {default:worker}=await import(new URL('src/index.js',root));
 const p=await getPlatformProxy({configPath:'wrangler.recovery-test.jsonc',persist:false,remoteBindings:false,envFiles:[]});t.after(()=>p.dispose());
 const db=p.env.AUTH_DB,registryDb=p.env.REGISTRY_DB;
 for(const path of ['../shared/onelink/d1-auth-schema.sql','../shared/onelink/registry-token-schema.sql','../registry-fixture/migrations/0001_initial.sql']){
 for(const q of readFileSync(new URL(path,import.meta.url),'utf8').replace(/^\s*--.*$/gm,'').split(';').filter(x=>x.trim()))await (path.includes('registry-fixture')?registryDb:db).prepare(q).run();
 }
 const {privateKey,publicKey}=await generateKeyPair('RS256'),jwk={...await exportJWK(publicKey),kid:'fixture',alg:'RS256'};
 const server=createServer((req,res)=>res.end(JSON.stringify({keys:[jwk]})));server.listen(0,'127.0.0.1');t.after(()=>server.close());await once(server,'listening');
 const issuer='https://domislink-sso-registry-staging.example.workers.dev',origin='https://domislink-onelink-staging.example.workers.dev',registryOrigin='https://domislink-services-registry-staging.example.workers.dev';
 const env={DB:registryDb,SSO_ISSUER:issuer,SSO_JWKS_URL:'http://127.0.0.1:'+server.address().port+'/jwks',REGISTRY_AUDIENCE:'domislink-central-services-registry'};
 const vault=await tokenVault(new Uint8Array(32).fill(7)),cookie='a'.repeat(64),session=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cookie))).toString('hex');
 await db.prepare('INSERT INTO onelink_sessions VALUES(?,?,?)').bind(session,'fixture',Date.now()+60000).run();
 const set=async admin=>{
 const token=await new SignJWT({scope:admin?'services:read services:write':'services:read',roles:admin?['domislink:services:admin']:[]}).setProtectedHeader({alg:'RS256',kid:jwk.kid}).setIssuer(issuer).setAudience(env.REGISTRY_AUDIENCE).setSubject(admin?'fixture-admin':'fixture-reader').setExpirationTime('5m').sign(privateKey);
 await db.prepare('INSERT OR REPLACE INTO onelink_registry_tokens VALUES(?,?)').bind(session,await vault.seal(session,{access_token:token,refresh_token:'fixture'})).run();
 };
 const handle=createStagingAuth({db,vault,issuer,redirectUri:origin+'/api/auth/callback',clientId:'dl_fixture',registryOrigin,fetcher:(url,opts)=>worker.fetch(new Request(url,opts),env)});
 const call=method=>handle(new Request(origin+'/api/registry/services',{method,headers:{origin,cookie:'__Host-onelink='+cookie},body:method==='POST'?JSON.stringify({id:'fixture-service',name:'Fixture',category:'test'}):undefined}));
 await set(false);assert.equal((await call('GET')).status,200);assert.equal((await call('POST')).status,403);
 await set(true);assert.equal((await call('POST')).status,201);
 assert.equal((await registryDb.prepare('SELECT count(*) n FROM services').first()).n,1);
 assert.equal((await registryDb.prepare('SELECT count(*) n FROM audit_events').first()).n,1);
 assert.equal((await registryDb.prepare('SELECT actor_sub FROM audit_events').first()).actor_sub,'fixture-admin');
 await assert.rejects(()=>db.prepare('SELECT * FROM audit_events').all());
 await assert.rejects(()=>registryDb.prepare('SELECT * FROM onelink_sessions').all());
});
