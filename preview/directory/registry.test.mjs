import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from './registry.mjs';
const row={id:'svc-church',base_url:'https://church.domislink.com',environment:'production',lifecycle:'ready',owner:'private-fixture'};
const approval={app:'church',service:row.id,public:true};
const run=(services,approvals=[approval])=>build({services},approvals);
test('only allowlisted public destinations, never inventory metadata',()=>{
 const html=run([row,{...row,id:'private-fixture',base_url:'https://pay.domislink.com'}]);
 assert.doesNotMatch(html,/private-fixture|svc-church|pay\.domislink\.com/);
 assert.match(html,/Registry review build/);
 assert.equal(run([{...row,base_url:row.base_url+'/'}]),html);
});
for(const [name,rows] of Object.entries({
 missing:[],duplicate:[row,row],truncated:Array(250).fill(row),
 staging:[{...row,environment:'staging'}],retired:[{...row,lifecycle:'retired'}],
 suffix:[{...row,base_url:row.base_url+'.example.org'}],
 redirect:[{...row,base_url:row.base_url+'/?redirect=other'}],
 plaintext:[{...row,base_url:'http://church.domislink.com'}]
}))test(name,()=>assert.throws(()=>run(rows)));
for(const app of ['app','apps','sec','admin','backend','pay','sso','wa','property','ai-studio','adstudio','ai-business'])
 test('no approval for '+app,()=>assert.throws(()=>run([row],[{...approval,app}])));
test('requires explicit approval',()=>{
 for(const list of [[],[approval,approval],[{...approval,public:'true'}],[{...approval,public:false}]])
  assert.throws(()=>run([row],list));
});
