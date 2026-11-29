import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {templates,verifyBlob} from '../shared/onelink/prepare-staging-infrastructure.mjs';
import {accountId} from '../shared/onelink/infrastructure-plan.mjs';
const now=1000000;
const inventory={accountId,environment:'staging',execute:false,paid:false,completeInventory:true,observedAt:now,databases:[{name:'domislink-sso-registry-staging-db',uuid:'a9fbade6-42b8-45b8-9afd-0c6558a4261d'}],workers:[]};
test('templates remain nondeployable and have no routes',()=>{
 const p=templates(inventory,now);
 assert.equal(p.templates.length,2);
 for(const t of p.templates){assert.equal(t.deployable,false);assert.equal(t.wranglerPreview.d1_databases[0].database_id,null);assert.equal(t.wranglerPreview.workers_dev,false);assert.equal(t.wranglerPreview.routes,undefined);}
});
test('pinned OneLink schema bytes match and tampering fails',()=>{
 const source=templates(inventory,now).templates[0].source;
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 for(const [path,sha] of source.files){
 const bytes=execFileSync('git',['cat-file','blob',source.commit+':'+path],{cwd});
 assert.ok(verifyBlob(bytes,sha),path+' pinned blob mismatch');
 const current=execFileSync('git',['cat-file','blob','HEAD:'+path],{cwd});
 assert.ok(verifyBlob(current,sha),path+' committed schema changed');
 const working=readFileSync(new URL('../'+path,import.meta.url));
 assert.ok(working.equals(bytes)||working.equals(Buffer.from(bytes.toString('utf8').replace(/\r?\n/g,'\r\n'))),path+' working schema changed');
 assert.equal(verifyBlob(Buffer.concat([bytes,Buffer.from('x')]),sha),false);
 }
});
test('production inventory rejected before template generation',()=>assert.throws(()=>templates({...inventory,environment:'production'},now)));
