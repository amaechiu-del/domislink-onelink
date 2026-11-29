import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {verifyEvidenceSignature} from '../shared/onelink/evidence-signature.mjs';
test('signed evidence rejects tampering and unknown reviewer; never authorizes',async()=>{
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 const payload=readFileSync(new URL('../docs/e04-authenticated-evidence-requirements.json',import.meta.url),'utf8');
 const signature=Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(payload))).toString('hex');
 const e={payload,signature,keyId:'reviewer'},keys={reviewer:pair.publicKey};
 const result=await verifyEvidenceSignature(e,keys);assert.equal(result.signatureVerified,true);assert.equal(result.executionAuthorized,false);assert.equal(result.authenticated,false);
 await assert.rejects(()=>verifyEvidenceSignature({...e,payload:payload+' '},keys));await assert.rejects(()=>verifyEvidenceSignature({...e,keyId:'unknown'},keys));
});
