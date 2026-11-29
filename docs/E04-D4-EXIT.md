# E04-D4 exit assessment
Historical verified baseline: 175 (Church 99, OneLink 55, Registry 14, SSO 7). SSO run 46235251147 and OneLink acceptance evidence run 46235241160 passed. New trust registry and local OAuth resource integration require fresh CI.

Approved candidate aa855ca674f6f50a5752fe0c127e52c0ba159d1d remains unchanged. Experimental OAuth is not a production replacement. Signed registry distribution currently accepts signed envelopes with an independently pinned root and atomic durable checkpoint interface; no live distribution service or durable store provisioned. Root provisioning, checkpoint bootstrap and recovery require independent approval. Local tests use memory only.

## Staging gates (not authorized)
- Inspect external Cloudflare failure logs without retry.
- Run authenticated read-only preflight against exact candidate, database and migration ledger; capture fresh bookmark and dry-run evidence.
- Review isolated disposable recovery rehearsal and obtain separate authorization before creating/restoring resources.
- Resolve administrator bootstrap dependency without weakening guards; verify actual identity, grant, callback, scope and exactly one audit event.
- Decide whether experimental OAuth remains separate or becomes a new reviewed candidate; no implicit promotion.
- Obtain separate migration, registration and deployment approvals; verify staging end-to-end before production review.

See E04-READONLY-DIAGNOSTICS.md and e04-authenticated-evidence-requirements.json. No remote operations authorized.

## Final exit update
176 verified historical cases; SSO 46235351510 passed 7/7. Local D1 checkpoint adapter added; persistent restart and CAS regression pending CI. No remote trust storage provisioned. Approved path: pinned aa855ca and guarded Church preflight only. Experimental path: separate security review, dependency lock and multi-user integration before any promotion. External monotonic trust anchor required for checkpoint database restoration.

### Authenticated preflight (operator PowerShell; read-only plus local compilation)
```powershell
Set-Location "$env:USERPROFILE\DomisLink-Staging\domislink-church"
$wr = '..\domislink-services-registry\node_modules\.bin\wrangler.cmd'
$previous = $env:CLOUDFLARE_ACCOUNT_ID
try {
  $env:CLOUDFLARE_ACCOUNT_ID = '03713ca2567633c4ab85e5ab8ef47cde'
  & $wr whoami
  if ($LASTEXITCODE -ne 0) { throw 'Authentication failed' }
  & $wr d1 info domislink-sso-registry-staging-db
  if ($LASTEXITCODE -ne 0) { throw 'Inventory failed' }
} finally { $env:CLOUDFLARE_ACCOUNT_ID = $previous }
```
Stop and independently verify account and database UUID a9fbade6-42b8-45b8-9afd-0c6558a4261d from inventory. Do not proceed on mismatch. Then, from same checkout, use the reviewed existing guard:
```powershell
& .\services\sso\scripts\New-RegistryMigrationPlan.ps1 -CandidateRoot (Resolve-Path '..\domislink-sso-candidate')
```
Expected candidate pin, migration blob d5b70fd10e427354f20d748f5feb0338ac6414fe, exact callback and scopes, pending migration, all authorization flags false. Inspect external Cloudflare check URLs using gh pr checks 29 --repo amaechiu-del/domislink-church. Do not retry builds. No remote operations authorized.
