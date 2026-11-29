# Guarded staging recovery and bootstrap — PLAN ONLY
No approval is implied. Do not run restore, migration, registration or deploy commands.
## Recovery
1. Verify authenticated account, exact staging database name and UUID against Church preflight manifest; reject production and unknown targets.
2. Obtain fresh read-only inventory, migration ledger, bookmark and timestamp. Free-plan Time Travel retention is seven days. Bookmark alone does not prove restoration.
3. Prepare a disposable isolated database with synthetic records for rehearsal, only after separate authorization and quota review. Never restore the existing staging or production database for a rehearsal.
4. Record pre/post counts, foreign-key checks, known marker rows and undo bookmark. Restore is destructive in-place; no cloning via Time Travel. Require write freeze, explicit target-specific approval and rollback owner before any execution.
5. Stop on mismatch, expired bookmark, concurrent writes, missing evidence or failed integrity check. Never log credentials.
## Administrator bootstrap
- Pin gateway candidate aa855ca674f6f50a5752fe0c127e52c0ba159d1d. Use Church New-RegistryBootstrapPlan.ps1 for read-only evidence; no fabricated client or administrator.
- Verify actual administrator identity and staging grant through authenticated evidence. Callback must be https://domislink-onelink-staging.amaechi-u.workers.dev/api/auth/callback; scopes openid profile email.
- Existing candidate requires registration endpoint and migration 0005; deployment guard requires actual client. Resolve circular dependency using separately reviewed isolated bootstrap or audited offline registration path, not guard bypass.
- Require exact one audit on registration, idempotent repeat, reader denial, discovery/JWKS and signed role verification. Separate migration and deployment approvals.
## External build investigation
Church f2b7f1a and 669871e check-runs report two failing Cloudflare production-target checks, apex-bridge and sso-gateway. GitHub regression succeeds and deployment job skipped. Latest inspected build IDs 30c22ddb-a29b-465e-ab43-9e5746793af0 and 0c6cddc5-2b19-40f5-bd94-81374ef670d3. GitHub exposes links but no root-cause logs. Inspect authenticated Cloudflare logs, repository/root directory, build command, branch and production trigger settings read-only. No retry or config changes without approval. Do not assume billing or build failure cause.
Reference: https://developers.cloudflare.com/d1/reference/time-travel/

## Read-only diagnostic checklist
Open the two recorded Cloudflare build URLs using the authenticated dashboard. Record failing phase, commit, root directory, build command, deploy command and branch trigger; redact tokens and environment values. Compare with GitHub check SHA and Worker ownership. Inspect configuration without saving; do not click retry, deploy, edit or reconnect. Report missing logs as unresolved. Pure plan validators are structural only, not authenticated proof or authorization.
