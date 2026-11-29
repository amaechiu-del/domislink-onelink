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
