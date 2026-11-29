import test from 'node:test';import assert from 'node:assert/strict';import {getPlatformProxy} from 'wrangler';import {localTrustCheckpoint} from '../shared/onelink/trust-checkpoint.mjs';import {acceptTrustRegistry} from '../shared/onelink/trust-registry.mjs';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
test('persistent D1 checkpoint survives restart and rejects stale transitions',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'trust-checkpoint-'));let p;
 const start=()=>getPlatformProxy({configPath:'wrangler.recovery-test.jsonc',persist:{path:dir},remoteBindings:false,envFiles:[]});
 try{p=await start();let db=p.env.AUTH_DB;await db.prepare('CREATE TABLE trust_checkpoint(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,digest TEXT NOT NULL)').run();
 let store=localTrustCheckpoint(db,'local-trust-test');await assert.rejects(()=>store.read());assert.throws(()=>localTrustCheckpoint(db,'production'));
 await db.prepare("INSERT INTO trust_checkpoint VALUES(1,0,'')").run();const old=await store.read(),next={version:1,digest:'a'.repeat(64)};
 const outcomes=await Promise.all([store.compareAndSet(old,next),store.compareAndSet(old,{version:2,digest:'b'.repeat(64)})]);assert.equal(outcomes.filter(Boolean).length,1);const expected=await store.read();
 await p.dispose();p=await start();store=localTrustCheckpoint(p.env.AUTH_DB,'local-trust-test');assert.deepEqual(await store.read(),expected);assert.equal(await store.compareAndSet(old,{version:3,digest:'c'.repeat(64)}),false);await assert.rejects(()=>store.compareAndSet(expected,old));
 }finally{if(p)await p.dispose();await rm(dir,{recursive:true,force:true})}
});
