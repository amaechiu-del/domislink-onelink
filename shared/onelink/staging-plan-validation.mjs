// Pure validation only. No network, database or command execution.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateRecoveryPlan(p,now=Date.now()){
 if(!p||p.environment!=='staging-rehearsal'||p.syntheticOnly!==true||p.execute!==false||!uuid.test(p.databaseId||'')||p.databaseId==='a9fbade6-42b8-45b8-9afd-0c6558a4261d'||!/^domislink-recovery-rehearsal-[a-z0-9-]+$/.test(p.databaseName||'')||typeof p.bookmark!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}$/i.test(p.bookmark)||!Number.isFinite(p.bookmarkTime)||p.bookmarkTime>now||now-p.bookmarkTime>=7*86400000)throw Error('Invalid rehearsal plan');
 return {validated:true,executionAuthorized:false,identityVerified:false};
}
export function validateBootstrapPlan(p){
 if(!p||p.environment!=='staging'||p.execute!==false||p.administratorVerified!==false||p.registrationAuthorized!==false||p.candidate!=='aa855ca674f6f50a5752fe0c127e52c0ba159d1d'||!/^dl_[A-Za-z0-9_-]+$/.test(p.clientId||'')||/fixture|candidate|placeholder|synthetic/i.test(p.clientId)||typeof p.subject!=='string'||!p.subject||p.subject.length>200||/\s|[\x00-\x1f\x7f]/.test(p.subject)||p.callback!=='https://domislink-onelink-staging.amaechi-u.workers.dev/api/auth/callback'||!Array.isArray(p.scopes)||p.scopes.length!==3||[...p.scopes].sort().join(' ')!=='email openid profile')throw Error('Invalid bootstrap plan');
 return {validated:true,administratorVerified:false,registrationAuthorized:false,executionAuthorized:false};
}
