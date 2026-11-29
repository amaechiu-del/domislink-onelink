import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareInfrastructure,accountId,targets} from '../shared/onelink/infrastructure-plan.mjs';
const now=1000000;
const base={accountId,environment:'staging',execute:false,paid:false,completeInventory:true,observedAt:now,databases:[{name:'domislink-sso-registry-staging-db',uuid:'a9fbade6-42b8-45b8-9afd-0c6558a4261d'}],workers:[]};
test('missing resources are planned, never authorized',()=>{
 const r=prepareInfrastructure(base,now);
 assert.equal(r.executionAuthorized,false);assert.equal(r.quotaVerified,false);
 assert.equal(r.resources.length,2);
 assert.ok(r.resources.every(x=>x.databaseId===null&&x.configReady===false&&x.workerStatus==='missing'));
});
for(const [key,value] of Object.entries({accountId:'wrong',environment:'production',execute:true,paid:true,completeInventory:false,observedAt:now-900001,databases:[],workers:['same','same']})){
 test('reject '+key,()=>assert.throws(()=>prepareInfrastructure({...base,[key]:value},now)));
}
test('reject future evidence',()=>assert.throws(()=>prepareInfrastructure({...base,observedAt:now+1},now)));
test('reject reused gateway UUID',()=>assert.throws(()=>prepareInfrastructure({...base,databases:[...base.databases,{name:targets[0].database,uuid:base.databases[0].uuid}]},now)));
test('existing resources require ownership review',()=>{
 const r=prepareInfrastructure({...base,workers:[targets[0].worker],databases:[...base.databases,{name:targets[0].database,uuid:'11111111-1111-4111-8111-111111111111'}]},now);
 assert.equal(r.resources[0].databaseStatus,'ownership-review');assert.equal(r.resources[0].workerStatus,'ownership-review');assert.equal(r.ownershipVerified,false);
});
