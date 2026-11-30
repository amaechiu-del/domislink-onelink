// Server-only encrypted token vault. No browser-visible tokens.
const enc=new TextEncoder(),dec=new TextDecoder();
export async function tokenVault(keyBytes){
 if(!(keyBytes instanceof Uint8Array)||keyBytes.length!==32)throw new Error('Vault requires a 256-bit key');
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt','decrypt']);
 return {
 async seal(session,tokens){
  if(typeof tokens.access_token!=='string'||typeof tokens.refresh_token!=='string'||!tokens.access_token||!tokens.refresh_token)throw new Error('Missing Registry credentials');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(session)},key,enc.encode(JSON.stringify({access_token:tokens.access_token,refresh_token:tokens.refresh_token})));
  return JSON.stringify({iv:Array.from(iv),cipher:Array.from(new Uint8Array(cipher))});
 },
 async open(session,value){
  const {iv,cipher}=JSON.parse(value);
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(iv),additionalData:enc.encode(session)},key,new Uint8Array(cipher))));
 }
 };
}
export async function registryRequest({origin,accessToken,method,path,filters,body,fetcher=fetch}){
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.origin!==origin||!/^domislink-services-registry-staging\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname))throw new Error('Invalid Registry origin');
 const write = path === '/v1/services' || path === '/v1/approvals';
 const read = write || path === '/v1/capabilities' || /^\/v1\/services\/[a-z][a-z0-9-]{1,63}$/.test(path);
 if (!(method === 'GET' && read || method === 'POST' && write)) throw new Error('Invalid Registry operation');
 if(typeof accessToken!=='string'||!accessToken||/\s/.test(accessToken))throw new Error('Invalid token');
 const target = new URL(path, u);
 if (method === 'GET' && path === '/v1/services' && filters) {
  for (const key of ['q', 'category', 'lifecycle', 'environment', 'capability', 'limit', 'cursor']) {
   const values = filters.getAll(key);
   if (values.length > 1) throw new Error('Duplicate Registry filter');
   if (values.length) target.searchParams.set(key, values[0]);
  }
 }
 const result = await fetcher(target.href,{
  method,
  headers:{authorization:'Bearer '+accessToken,'content-type':'application/json',accept:'application/json'},
  body:method==='POST'?JSON.stringify(body):undefined,
  redirect:'manual',
  cache:'no-store'
 });
 if (result.status >= 300 && result.status < 400) throw new Error('Unexpected Registry redirect');
 return result;
}

 // Consume the old encrypted credential before exchanging it. Concurrent requests
 // fail closed; ambiguous network failures require reauthentication, not replay.
export async function rotateRegistryCredentials({db,session,sealed,vault,exchange,revokeOrphan=async()=>{}}){
 const old=await vault.open(session,sealed);
 const marker='rotation:'+sealed;
 const claimed=await db.prepare('UPDATE onelink_registry_tokens SET sealed=? WHERE session_hash=? AND sealed=? RETURNING session_hash').bind(marker,session,sealed).first();
 if(!claimed)return null;
 try{
  const next=await exchange(old.refresh_token);
  if(next.refresh_token===old.refresh_token)throw new Error('Refresh token was not rotated');
  const encrypted=await vault.seal(session,next);
  const saved=await db.prepare('UPDATE onelink_registry_tokens SET sealed=? WHERE session_hash=? AND sealed=? RETURNING session_hash').bind(encrypted,session,marker).first();
  if(!saved){await revokeOrphan(next);return null;}
  return next;
 }catch{
  await revokeOrphan(old);
  await db.prepare('DELETE FROM onelink_registry_tokens WHERE session_hash=? AND sealed=?').bind(session,marker).run();
  return null;
 }
}
