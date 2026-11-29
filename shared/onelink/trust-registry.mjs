import {verifyCurrentEvidence} from './evidence-signature.mjs';
// Root key and durable checkpoint store must be provisioned independently.
// Store.compareAndSet(expected,next) must be atomic and durable.
export async function acceptTrustRegistry(envelope,root,store,now=Date.now()){
 if(!Number.isSafeInteger(now)||root?.type!=='public'||root.algorithm.name!=='ECDSA'||root.algorithm.namedCurve!=='P-256'||typeof envelope?.payload!=='string'||envelope.payload.length>100000||! /^[a-f0-9]{128}$/i.test(envelope.signature||''))throw Error('Invalid registry envelope');
 const bytes=new TextEncoder().encode(envelope.payload);
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},root,Uint8Array.from(envelope.signature.match(/../g),x=>parseInt(x,16)),bytes))throw Error('Untrusted registry');
 const p=JSON.parse(envelope.payload);
 if(p.purpose!=='domislink-e04-reviewer-registry'||!Number.isSafeInteger(p.version)||p.version<1||!Number.isSafeInteger(p.issuedAt)||!Number.isSafeInteger(p.expiresAt)||p.issuedAt>now||p.expiresAt<=now||p.expiresAt-p.issuedAt>86400000||!Array.isArray(p.keys)||p.keys.length>100)throw Error('Invalid registry policy');
 const keys=Object.create(null);
 for(const e of p.keys){
 if(typeof e.id!=='string'||! /^[a-zA-Z0-9_-]{1,80}$/.test(e.id)||Object.hasOwn(keys,e.id)||!['active','revoked'].includes(e.status)||!Number.isSafeInteger(e.notBefore)||!Number.isSafeInteger(e.notAfter)||e.notAfter<=e.notBefore)throw Error('Invalid reviewer');
 keys[e.id]={status:e.status,notBefore:e.notBefore,notAfter:e.notAfter,key:await crypto.subtle.importKey('jwk',e.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])};
 }
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const old=await store.read();
 if(!old||!Number.isSafeInteger(old.version)||p.version<old.version||(p.version===old.version&&digest!==old.digest))throw Error('Registry rollback or missing checkpoint');
 if(p.version>old.version&&!await store.compareAndSet(old,{version:p.version,digest}))throw Error('Concurrent registry update');
 return {version:p.version,verify:async(envelope,at=Date.now())=>{const current=await store.read();if(!Number.isSafeInteger(at)||at<now||!current||current.version!==p.version||current.digest!==digest||at>=p.expiresAt)throw Error('Registry no longer current');const result=await verifyCurrentEvidence(envelope,keys,at);const after=await store.read();if(!after||after.version!==p.version||after.digest!==digest)throw Error('Registry changed during verification');return result;}};
}
