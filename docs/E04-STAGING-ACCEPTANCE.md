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

## D3.10 evidence
- 970d20a run 46233214480: 23 contract tests and one local D1 test passed.
- b227daa / 7535816: actual Registry integration pinned to 5c06e9313752c4ac5432688e39d8944c9e790adb; CI pending. Cross-repository checkout may require authorized read access if private.
- Experimental gateway branch feature/e04-token-family-isolated: scoped family primitives and SQLite tests, not mounted; no production migration. Full token persistence and family revocation transaction integration remain pending.
- Approved gateway candidate unchanged; release authorization remains false.

## D3.11 evidence
- Run 46233313601: 24 baseline cases passed; pinned Registry checkout succeeded but npm ci failed because fixture has no lockfile. f762c99 corrects installation; independent bindings and signed audit subject tests committed, awaiting CI.
- Experimental run 46233338265: one SQLite family test passed. Independent experimental schema, guarded D1 batch rotation and revocation, rollback and race tests added; acceptance pending.
- No remote migration or deployment authorized. Gateway candidate unchanged.

## D3.12 evidence
- Exact head f762c99 run 46233417474: 23 contract cases, one local D1 recovery case, one actual pinned Registry integration case passed. Independent local bindings, reader denial, admin write and signed audit identity exercised.
- Experimental 224ee53 run 46233448129: SQLite primitive and actual local D1 transaction tests passed.
- 61c489c adds wrong-subject, duplicate hash rollback and rotation/revocation race coverage; CI pending.
- Registry lock candidate workflow 25911ec on feature/e04-registry-lockfile; artifact generation and verification pending; no lockfile merged or fixture pin changed.
- Local acceptance does not authorize remote staging, migration, cron or production. External Cloudflare checks and authenticated gateway bootstrap remain outstanding.

## D3.14 evidence
- Registry import e259505 run 46234215581: checksum matched, 14 tests passed, lockfile-only commit a6e887e59cb6077b4dc7650c231dda07ec19f3fe verified.
- SHA256 f2b7eb3c579069713b9e9e622c9b0d07e0333add9f71e0e3293a6b40b438e5fe.
- Experimental run 46233533863: three tests passed. Experimental gateway remains unmounted.
- OneLink fixture pin updated to locked Registry commit; clean install and checksum enforced; latest CI pending. Root OneLink test tools still need reviewed lockfile.
- Release blockers: external Cloudflare checks, fresh authenticated preflight, recovery restoration rehearsal, authenticated administrator bootstrap, explicit migration/deployment approval, full gateway token-family integration or explicit residual-risk decision. No remote execution authorized.

## D3.15 evidence
- Run 46234282408 verified 25 passes and Registry checksum. OneLink root test package and lock generation workflow added; import and enforcement pending.
- Guarded staging runbook added. Cloudflare check-runs confirm both failures; root cause unavailable without dashboard logs. No restoration or bootstrap executed.

## D3.17 evidence
- Import run 46234470317 checksum matched and 24 passed; non-fast-forward push rejected. 7114aa6 adds fetch/rebase without force.
- d504edf run 46234497650: 39 contract/plan tests passed; missing lock prevented remaining local gates. Strengthened bookmark syntax and bootstrap evidence guards; four additional tests pending CI.
- Structural validation does not establish ownership, bookmark existence or administrator authority. No remote execution authorized.

## D3.18 evidence
- Import run 46234555183 passed checksum and 24 tests; rebase and normal push succeeded. Lockfile-only commit 49eb0cdc3c1989d231822dd5b06dc5a238ae93f0 confirmed. Expected SHA256 2cc3e1e69e54f71b1be8d3371fdb43242a3d70a6529b923bb3fed2c69c71c337.
- Fresh full locked CI required: 43 contract/plan cases plus 2 local D1/cross-service cases. No remote authorization.
- Before staging: inspect external Cloudflare build logs read-only; refresh authenticated inventory and bookmark; separately approve disposable recovery exercise; resolve administrator bootstrap circular dependency; verify signed grants and exact callback; separately authorize migration 0005 and deployment. Production remains locked. Experimental family integration remains separate.

## D3.19 accepted local baseline
Run 46234641699 at e271e2595f9fb5214ed67822419d98a81fad87c2: 43+1+1 passed, both SHA256 checks OK and both npm ci commands succeeded. Historical independent baselines: Church 99 (46232552515), Registry 14 (46234215581), experimental SSO 3 (46233533863). Aggregate 161, not a single end-to-end run.

## Authenticated release checklist (not authorization)
- [ ] Verify exact gateway source aa855ca674f6f50a5752fe0c127e52c0ba159d1d and migration 0005 blob d5b70fd10e427354f20d748f5feb0338ac6414fe; clean checkout, pinned migration manifest, candidate dry-run.
- [ ] Verify OneLink lock commit 49eb0cdc3c1989d231822dd5b06dc5a238ae93f0 SHA256 2cc3e1e69e54f71b1be8d3371fdb43242a3d70a6529b923bb3fed2c69c71c337 and Registry fixture a6e887e59cb6077b4dc7650c231dda07ec19f3fe SHA256 f2b7eb3c579069713b9e9e622c9b0d07e0333add9f71e0e3293a6b40b438e5fe.
- [ ] Fresh authenticated inventory: domislink-sso-registry-staging-db UUID a9fbade6-42b8-45b8-9afd-0c6558a4261d, exact staging Worker, four expected ledger entries, current timestamp-linked bookmark. Historical bookmark is not fresh evidence. D1 Time Travel is in-place destructive; Free retention seven days; compare row counts, not bookmark advancement alone (https://developers.cloudflare.com/d1/reference/time-travel/).
- [ ] Separate approval for synthetic disposable restoration rehearsal, quota check and undo evidence; never restore live staging or production for rehearsal.
- [ ] Resolve external Cloudflare build failures using read-only logs; no retry or settings change.
- [ ] Resolve bootstrap circular dependency with reviewed isolated bootstrap or audited offline path; verify real administrator subject/grant, real client, callback https://domislink-onelink-staging.amaechi-u.workers.dev/api/auth/callback and scopes openid profile email. Exactly one audit on registration, reader denied, repeat idempotent. No fabricated IDs or guard bypass.
- [ ] Review experimental family integration or explicitly accept residual risk before release; offline JWTs remain valid until expiration.
- [ ] Separate explicit approvals for migration 0005, staging deployment, and later production. No remote actions authorized by this checklist.

## D4.2 baseline and authenticity requirements
171 independently verified cases: Church 99, Registry 14, OneLink 53 (46234923811, both lock checks passed), experimental SSO 5 (46234897458). Evidence references require authenticated source retrieval, immutable artifact digest, reviewer verification of target and timestamp, and independent approval; a fixture or self-attested observed flag never authenticates evidence. Do not include credentials. Local confidential-client experiment uses synthetic single-subject client bindings, not production OIDC. New CI pending.

## D4.3
172 historical verified cases (99 Church + 53 OneLink + 14 Registry + 6 experimental SSO, run 46235029830). New isolated atomic code/issuance and signed evidence tests pending CI. Signature verifies exact payload bytes against an external trusted P-256 reviewer key, not truth of claims or authorization. Fixed experimental read scope and local audience only. No remote operations authorized.

## D4.4
173 historical verified cases: Church 99, Registry 14, SSO 6 (46235121869), OneLink 54 (46235140353). Both lock checks passed. Sign exact UTF-8 payload bytes; do not reserialize before verifying. Use independent current reviewer registry, unique immutable key IDs, active status and bounded validity; revoke compromised keys immediately and reject at verification time. Registry distribution and anti-rollback policy require separate review. Signature does not authenticate source claims or grant authorization. New local CI pending.
