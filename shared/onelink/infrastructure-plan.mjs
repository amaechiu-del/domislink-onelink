// Offline preparation only. Never executes Cloudflare commands.
export const accountId='03713ca2567633c4ab85e5ab8ef47cde';
export const targets=Object.freeze([
 Object.freeze({worker:'domislink-onelink-staging',database:'domislink-onelink-staging-db',binding:'AUTH_DB'}),
 Object.freeze({worker:'domislink-services-registry-staging',database:'domislink-services-registry-staging-db',binding:'DB'})
]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function prepareInfrastructure(p,now=Date.now()){
 if(!p||p.accountId!==accountId||p.environment!=='staging'||p.execute!==false||p.paid!==false||p.completeInventory!==true||!Number.isFinite(p.observedAt)||p.observedAt>now||now-p.observedAt>900000||!Array.isArray(p.databases)||!Array.isArray(p.workers))throw Error('Invalid inventory');
 const ids=new Set(),names=new Set();
 for(const d of p.databases){
  if(!d||typeof d.name!=='string'||!uuid.test(d.uuid)||ids.has(d.uuid.toLowerCase())||names.has(d.name))throw Error('Ambiguous database inventory');
  ids.add(d.uuid.toLowerCase());names.add(d.name);
 }
 if(p.workers.some(w=>typeof w!=='string'||!w)||new Set(p.workers).size!==p.workers.length)throw Error('Ambiguous worker inventory');
 const gateway=p.databases.find(d=>d.name==='domislink-sso-registry-staging-db');
 if(gateway?.uuid!=='a9fbade6-42b8-45b8-9afd-0c6558a4261d')throw Error('Gateway inventory mismatch');
 return {mode:'plan-only',executionAuthorized:false,quotaVerified:false,ownershipVerified:false,resources:targets.map(t=>{
  const d=p.databases.find(d=>d.name===t.database);
  return {...t,databaseId:d?.uuid??null,databaseStatus:d?'ownership-review':'missing',workerStatus:p.workers.includes(t.worker)?'ownership-review':'missing',configReady:false};
 })};
}
