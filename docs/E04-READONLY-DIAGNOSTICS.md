# Read-only diagnostics (PowerShell)
Use existing authenticated Wrangler session and pinned Church checkout. Do not run deploy, restore, migration apply, or build retry.
```powershell
wrangler whoami
wrangler d1 info domislink-sso-registry-staging-db
wrangler d1 time-travel info domislink-sso-registry-staging-db
gh api repos/amaechiu-del/domislink-church/commits/669871e7eda3b3c5b9d06ca078e41024bf3959b8/check-runs --jq '.check_runs[] | {name,conclusion,details_url}'
```
Confirm account and UUID against evidence requirements before further reads. Use existing guarded Church preflight for ledger and candidate compilation; do not treat a bookmark as restoration proof. Open Cloudflare build details read-only; capture failed phase, source SHA, root directory, commands and branch trigger without secrets. No retry.
Bootstrap: first review the circular dependency resolution, then separately authorize each remote step; no synthetic client, no bypass. Exact acceptance: one audit on real registration, repeat idempotent, reader denied, signed admin scope verified, exact callback and scopes. All evidence must be authenticated, fresh and independently reviewed. The JSON requirements are a checklist, not an authorization or validator.
