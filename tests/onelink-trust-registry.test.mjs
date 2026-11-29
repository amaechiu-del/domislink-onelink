import test from 'node:test';import assert from 'node:assert/strict';import {acceptTrustRegistry} from '../shared/onelink/trust-registry.mjs';
test('root-signed registry rejects rollback equivocation tampering and missing checkpoint',async()=>{
 const root=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']),now=Date.now();
 let state={version:0,digest:''};const store={read:async()=>state,compareAndSet:async(a,b)=>{if(a!==state)return false;state=b;return true}};
 const sign=async(version,extra={})=>{const payload=JSON.stringify({purpose:'domislink-e04-reviewer-registry',version,issuedAt:now,expiresAt:now+10000,keys:[],...extra});return {payload,signature:Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},root.privateKey,new TextEncoder().encode(payload))).toString('hex')}};
 const a=await sign(1),b=await sign(2);await acceptTrustRegistry(a,root.publicKey,store,now);await acceptTrustRegistry(b,root.publicKey,store,now);
 await assert.rejects(()=>acceptTrustRegistry(a,root.publicKey,store,now));await assert.rejects(async()=>acceptTrustRegistry(await sign(2,{expiresAt:now+20000}),root.publicKey,store,now));await assert.rejects(()=>acceptTrustRegistry({...b,payload:b.payload+' '},root.publicKey,store,now));await assert.rejects(()=>acceptTrustRegistry(b,root.publicKey,{read:async()=>null},now));
});
