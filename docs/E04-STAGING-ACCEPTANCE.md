# E04 staging acceptance — not a release authorization

## Verified baseline
- Church 669871e, run 46232552515: 99 regression cases, candidate build dry-run.
- OneLink b7f0288, run 46232818604: 21 tests, zero failures; mounted proxy uses simulated Registry responses.
- Registry run 46231732203: 14 tests, local D1 atomic write and audit.
- Central gateway candidate aa855ca674f6f50a5752fe0c127e52c0ba159d1d: pinned; migration 0005 remains pending.
- Authenticated preflight previously reported recovery bookmark verified, candidate verified, migration and deployment authorization false. Restore not tested.

## New acceptance work
- c677f9e: local workerd D1 gate, remote bindings disabled, dummy database ID, no persistence, no credentials.
- Require exact-head CI logs before accepting new gate.
- Actual cross-repository Registry Worker authorization through OneLink remains pending.
- Positive scheduled execution and real gateway revocation contract remain pending.
- Rotation sentinel loses prior credentials during interrupted exchange; uncertain refresh response and token-family revocation need resolution.
- External Cloudflare build failures remain unresolved.
- No remote migrations, registration, cron activation or deployments authorized.
- Staging bootstrap needs separately authorized administrator, client registration and migration plan.
- Production remains locked.

## D3.9 evidence
- a27147e run 46233139939: 21 contract tests and one actual local workerd D1 test passed.
- Prior encrypted credentials retained in rotation marker; interrupted recovery persistence test added, CI pending.
- Positive scheduled handler test uses simulated gateway, CI pending.
- Pinned gateway /oauth/revoke accepts token and client_id; updates matching hashes, not descendants. Offline JWTs remain valid until expiry.

## Proposed gateway token-family design (review required)
- Add family identifier to refresh records, with explicit legacy migration policy and indexed family lookup.
- Serialize rotation and family revocation using guarded D1 batch operations; reject refresh when family revoked.
- Revoke family on authenticated logout or detected reuse, with client/subject binding; define idempotent response and audit without token values.
- Test concurrent rotation/revocation, replay, wrong client, legacy rows, and ambiguous network response on local D1.
- Short-lived offline access JWTs remain a residual risk; evaluate introspection or revocation epoch separately.
- No gateway migration or deployment authorized. Actual pinned Registry Worker integration remains pending.
