import test from "node:test";
import assert from "node:assert/strict";
import {eligible} from "../shared/onelink/consent.mjs";
for(const feature of ["advertising","referrals","subscriptions","revenue","analytics"]){
  test(feature+" requires matching tenant, app, approval, session and consent",()=>{
    const resource={tenantId:"a",appId:"fixture"};
    const session={tenantId:"a",userId:"user",verified:true,expiresAt:10};
    const consent={...resource,userId:"user",[feature]:true,expiresAt:10};
    const approval={...resource,publicStatus:"approved",[feature]:"approved"};
    const check=(s,c,a)=>eligible(feature,{...session,...s},resource,{...consent,...c},{...approval,...a},5);
    assert.ok(check());
    for(const args of [[{verified:false}],[{expiresAt:5}],[{tenantId:"b"}],[{userId:"b"}],
      [{},{revoked:true}],[{},{expiresAt:4}],[{},{appId:"b"}],[{},{[feature]:false}],
      [{},{},{[feature]:"pending"}],[{},{},{tenantId:"b"}],[{},{},{publicStatus:"rejected"}]])
      assert.equal(check(...args),false);
  });
}
