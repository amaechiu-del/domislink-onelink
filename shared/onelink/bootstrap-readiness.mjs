// Plan-only: operator observations never authorize execution.
export function assessBootstrap(p,now=Date.now()){
 const expected=['0001_identity_users.sql','0002_oidc_core.sql','0003_identity_methods.sql','0004_rate_limits.sql'];
 if(!Number.isSafeInteger(now)||p?.databaseId!=='a9fbade6-42b8-45b8-9afd-0c6558a4261d'||p.candidate!=='aa855ca674f6f50a5752fe0c127e52c0ba159d1d'||!Array.isArray(p.ledger)||JSON.stringify(p.ledger)!==JSON.stringify(expected)||p.clients!==0||p.execute!==false)throw Error('Unexpected staging baseline');
 const missing=[];
 if(typeof p.bookmark!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}$/.test(p.bookmark)||!Number.isSafeInteger(p.bookmarkTime)||p.bookmarkTime>now||now-p.bookmarkTime>=86400000)missing.push('fresh recovery bookmark');
 for(const k of ['integrityVerified','isolatedRecoveryVerified','administratorVerified','bootstrapPathReviewed','cloudflareFailuresResolved'])if(p[k]!==true)missing.push(k);
 return {missing,readyForIndependentReview:missing.length===0,executionAuthorized:false,registrationAuthorized:false,migrationAuthorized:false,restoreAuthorized:false,deploymentAuthorized:false};
}
