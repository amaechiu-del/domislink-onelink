import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realpath} from 'node:fs/promises';
import {probe} from './local-probe.mjs';
test('approved Node version probe',async()=>{
 const executable=await realpath(process.execPath);
 const result=await probe({id:'node',executable,approvedExecutables:[executable]});
 assert.equal(result.status,'responded');
 assert.match(result.versionOutput,/^v\d+/);
 assert.equal(result.paidCalls,0);
});
test('unapproved path denied',async()=>assert.rejects(probe({id:'node',executable:process.execPath,approvedExecutables:[]})));
test('specialist and arbitrary commands denied',async()=>assert.rejects(probe({id:'codex',executable:process.execPath,approvedExecutables:[process.execPath]})));
