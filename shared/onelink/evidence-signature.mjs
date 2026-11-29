// Trust key must be supplied out-of-band by the independent reviewer.
import {validateEvidence} from './authenticated-evidence.mjs';
export async function verifyEvidenceSignature({payload,signature,keyId},trustedKeys,now=Date.now()){
 if(typeof payload!=='string'||payload.length>1000000||typeof signature!=='string'||!/^[a-f0-9]{128}$/i.test(signature)||typeof keyId!=='string'||!Object.hasOwn(trustedKeys,keyId))throw Error('Invalid signature envelope');
 const key=trustedKeys[keyId];
 if(key.algorithm.name!=='ECDSA'||key.algorithm.namedCurve!=='P-256'||key.type!=='public')throw Error('Invalid trust key');
 const bytes=Uint8Array.from(signature.match(/../g),x=>parseInt(x,16));
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes,new TextEncoder().encode(payload)))throw Error('Evidence signature invalid');
 const result=validateEvidence(JSON.parse(payload),now);
 return {...result,signatureVerified:true,executionAuthorized:false};
}

// Current trust registry is supplied independently; revoked keys never qualify.
export async function verifyCurrentEvidence(envelope,registry,now=Date.now()){
 if(!Number.isSafeInteger(now)||!registry||!Object.hasOwn(registry,envelope.keyId))throw Error('Unknown reviewer');
 const entry=registry[envelope.keyId];
 if(!entry||entry.status!=='active'||!Number.isSafeInteger(entry.notBefore)||!Number.isSafeInteger(entry.notAfter)||entry.notBefore>now||entry.notAfter<=now)throw Error('Reviewer key unavailable');
 const result=await verifyEvidenceSignature(envelope,{[envelope.keyId]:entry.key},now);
 return {...result,reviewerKeyCurrent:true,executionAuthorized:false};
}
