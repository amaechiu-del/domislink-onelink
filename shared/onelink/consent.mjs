// Server-side eligibility only. All arguments must come from verified server records.
const features = new Set(["advertising","referrals","subscriptions","revenue","analytics"]);
export function eligible(feature,session,resource,consent,approval,now=Date.now()){
  if (!features.has(feature) || session?.verified !== true || !session.userId ||
      !session.tenantId || !resource?.appId || !Number.isFinite(session.expiresAt) ||
      session.expiresAt <= now || !Number.isFinite(now)) return false;
  if (![resource,consent,approval].every(record=>record?.tenantId===session.tenantId &&
      record.appId===resource.appId)) return false;
  return approval.publicStatus==="approved" && approval[feature]==="approved" &&
    consent.userId===session.userId && consent[feature]===true && !consent.revoked &&
    Number.isFinite(consent.expiresAt) && consent.expiresAt>now;
}
