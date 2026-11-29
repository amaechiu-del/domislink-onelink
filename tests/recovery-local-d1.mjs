import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getPlatformProxy} from 'wrangler';
import {createStagingAuth} from '../shared/onelink/staging-auth-routes.mjs';
import {tokenVault} from '../shared/onelink/registry-server.mjs';
import {revocationRecovery} from '../shared/onelink/revocation-recovery.mjs';
test('local workerd D1: logout rollback and encrypted recovery',async()=>{
 const platform=await getPlatformProxy({configPath:'wrangler.recovery-test.jsonc',persist:false,remoteBindings:false,envFiles:[]});
 try{
 const db=platform.env.AUTH_DB;
 for(const file of ['d1-auth-schema.sql','registry-token-schema.sql','revocation-recovery-schema.sql']){
  const source=readFileSync(new URL('../shared/onelink/'+file,import.meta.url),'utf8');
  for(const statement of source.replace(/^\s*--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean))await db.prepare(statement).run();
 }
 const vault=await tokenVault(new Uint8Array(32).fill(7));
 const token='a'.repeat(64),session=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
 const now=Date.now(),credentials={access_token:'test-access',refresh_token:'test-refresh'};
 await db.prepare('INSERT INTO onelink_sessions VALUES(?,?,?)').bind(session,'fixture',now+60000).run();
 await db.prepare('INSERT INTO onelink_registry_tokens VALUES(?,?)').bind(session,await vault.seal(session,credentials)).run();
 const origin='https://domislink-onelink-staging.example.workers.dev';
 const handle=createStagingAuth({db,vault,issuer:'https://domislink-sso-registry-staging.example.workers.dev',redirectUri:origin+'/api/auth/callback',clientId:'dl_fixture',registryOrigin:'https://domislink-services-registry-staging.example.workers.dev',clock:()=>now,fetcher:async()=>new Response(null,{status:503})});
 const logout=()=>handle(new Request(origin+'/api/auth/logout',{method:'POST',headers:{origin,cookie:'__Host-onelink='+token}}));
 const count=async table=>(await db.prepare('SELECT count(*) n FROM '+table).first()).n;
 await db.prepare("CREATE TRIGGER fail_logout BEFORE DELETE ON onelink_sessions BEGIN SELECT RAISE(ABORT,'fixture'); END").run();
 assert.equal((await logout()).status,400);
 assert.equal(await count('onelink_sessions'),1);assert.equal(await count('onelink_registry_tokens'),1);assert.equal(await count('onelink_revocations'),0);
 await db.prepare('DROP TRIGGER fail_logout').run();
 assert.equal((await logout()).status,502);
 assert.equal(await count('onelink_sessions'),0);assert.equal(await count('onelink_registry_tokens'),0);assert.equal(await count('onelink_revocations'),1);
 let calls=0;
 await revocationRecovery({db,vault,clock:()=>now+60001,revoke:async c=>{assert.deepEqual(c,credentials);calls++;return true;}}).drain();
 assert.equal(calls,1);assert.equal(await count('onelink_revocations'),0);
 }finally{await platform.dispose();}
});
