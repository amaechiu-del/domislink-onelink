import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {verifyBlob} from '../shared/onelink/prepare-staging-infrastructure.mjs';
const manifest=JSON.parse(readFileSync(new URL('../shared/onelink/staging-infrastructure-manifest.json',import.meta.url)));
test('pinned migration package applies in order to isolated databases',()=>{
 const databases=manifest.targets.map(()=>new DatabaseSync(':memory:'));
 try{
 for(const [i,target] of manifest.targets.entries()){
 const cwd=i===0?'.':'registry-fixture';
 assert.equal(target.databaseId,null);
 for(const [path,hash] of target.files){
 const bytes=execFileSync('git',['cat-file','blob',target.commit+':'+path],{cwd});
 assert.ok(verifyBlob(bytes,hash),path);
 databases[i].exec(bytes.toString('utf8'));
 }
 assert.equal(databases[i].prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }
 const tables=db=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name);
 assert.ok(tables(databases[0]).includes('onelink_sessions'));
 assert.ok(tables(databases[0]).includes('onelink_revocations'));
 assert.ok(tables(databases[1]).length>0);
 assert.ok(!tables(databases[1]).some(n=>n.startsWith('onelink_')));
 }finally{for(const db of databases)db.close();}
});
