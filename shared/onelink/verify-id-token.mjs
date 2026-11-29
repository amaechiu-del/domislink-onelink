const decode=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw new Error('Invalid JWT encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));};
const json=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(s)));
// jwks must be obtained from the configured trusted issuer, never from token headers.
export async function verifyIdToken(token,{issuer,audience,nonce,jwks,now=Date.now()}) {
 if(typeof token!=='string'||token.length>32768||!issuer||!audience||!nonce)throw new Error('Invalid token context');
 const parts=token.split('.');if(parts.length!==3)throw new Error('Invalid JWT');
 const [h,p,s]=parts, header=json(h);
 if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit||header.jku||header.jwk||header.x5u)throw new Error('Invalid JWT header');
 const keys=jwks.keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 if(keys.length!==1)throw new Error('Unknown signing key');
 const key=await crypto.subtle.importKey('jwk',keys[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(key.algorithm.modulusLength<2048||!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+p)))throw new Error('Invalid signature');
 const c=json(p),time=now/1000;
 if(c.iss!==issuer||c.nonce!==nonce||typeof c.sub!=='string'||!c.sub||!Number.isFinite(c.exp)||c.exp<=time||!Number.isFinite(c.iat)||c.iat>time+60||(c.nbf!==undefined&&(!Number.isFinite(c.nbf)||c.nbf>time))||!(c.aud===audience||(Array.isArray(c.aud)&&c.aud.includes(audience)&&(c.aud.length===1||c.azp===audience)))||(c.azp!==undefined&&c.azp!==audience))throw new Error('Invalid token claims');
 return c;
}
