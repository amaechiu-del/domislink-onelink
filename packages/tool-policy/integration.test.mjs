import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mediaPlan,runBatch,githubRepository,cloudflarePages} from './index.mjs';
test('media plans require isolation',()=>{const p=mediaPlan({kind:'audio',from:'wav',to:'mp3'});assert.equal(p.requiresSandbox,true);assert.equal(p.networkAllowed,false);assert.equal(p.automaticSpend,0);});
test('reject arbitrary formats',()=>assert.throws(()=>mediaPlan({kind:'image',from:'../../secret',to:'png'})));
test('dependency failure blocks successor',async()=>{const r=await runBatch([{id:'a',kind:'read',readOnly:true,dependsOn:[]},{id:'b',kind:'read',readOnly:true,dependsOn:['a']}],{read:async()=>{throw Error('failure')}});assert.deepEqual(r.map(x=>x.status),['failed','blocked']);});
test('reject write task',async()=>assert.rejects(runBatch([{id:'a',kind:'read',readOnly:false,dependsOn:[]}],{read:async()=>1})));
test('repository scope denied before network',()=>assert.throws(()=>githubRepository({owner:'a',repo:'b',allowedRepositories:[],fetcher:()=>assert.fail('network')})));
test('cloud project scope denied before network',()=>assert.throws(()=>cloudflarePages({account:'a'.repeat(32),project:'b',allowedProjects:[],fetcher:()=>assert.fail('network')})));
