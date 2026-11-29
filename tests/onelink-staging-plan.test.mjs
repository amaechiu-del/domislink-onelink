import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRecoveryPlan,validateBootstrapPlan} from '../shared/onelink/staging-plan-validation.mjs';
const now=Date.now(),r={environment:'staging-rehearsal',syntheticOnly:true,execute:false,databaseId:'00000000-0000-4000-8000-000000000004',databaseName:'domislink-recovery-rehearsal-test',bookmark:'0000000c-00000000-00005132-9f49312920bd28c3c6913ae7cf3141c7',bookmarkTime:now};
const b={environment:'staging',execute:false,administratorVerified:false,registrationAuthorized:false,candidate:'aa855ca674f6f50a5752fe0c127e52c0ba159d1d',clientId:'dl_example',subject:'subject-example',callback:'https://domislink-onelink-staging.amaechi-u.workers.dev/api/auth/callback',scopes:['openid','profile','email']};
test('recovery plan is validation only',()=>assert.deepEqual(validateRecoveryPlan(r,now),{validated:true,executionAuthorized:false,identityVerified:false}));
for(const [key,value] of Object.entries({environment:'production',syntheticOnly:false,execute:true,databaseId:'a9fbade6-42b8-45b8-9afd-0c6558a4261d',databaseName:'production',bookmarkTime:now-7*86400000,bookmark:''}))test('recovery rejects '+key,()=>assert.throws(()=>validateRecoveryPlan({...r,[key]:value},now)));
test('bootstrap plan never authorizes execution',()=>assert.equal(validateBootstrapPlan(b).administratorVerified,false));
for(const [key,value] of Object.entries({environment:'production',execute:true,candidate:'main',clientId:'dl_fixture',subject:'bad subject',callback:'https://example.com',scopes:['openid','openid','email']}))test('bootstrap rejects '+key,()=>assert.throws(()=>validateBootstrapPlan({...b,[key]:value})));

test('recovery rejects malformed bookmark',()=>assert.throws(()=>validateRecoveryPlan({...r,bookmark:'fixture'},now)));
test('recovery rejects future bookmark',()=>assert.throws(()=>validateRecoveryPlan({...r,bookmarkTime:now+1},now)));
test('bootstrap rejects asserted administrator verification',()=>assert.throws(()=>validateBootstrapPlan({...b,administratorVerified:true})));
test('bootstrap rejects asserted registration authorization',()=>assert.throws(()=>validateBootstrapPlan({...b,registrationAuthorized:true})));
