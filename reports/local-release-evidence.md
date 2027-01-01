# OneLink local release evidence

Generated: 2027-01-01T20:33:46.811Z
Commit: f70e1130db128ceb1e8fcf63184cd377d9aa79d6
Node: v24.24.0
npm: 11.21.3

| Gate | Result | Command |
|---|---|---|
| registry | PASS | node scripts/validate-public-registry.mjs |
| redirects | PASS | node scripts/validate-redirect-matrix.mjs |
| release | PASS | node scripts/validate-release-candidate.mjs |
| browser-contract | PASS | node scripts/browser-contract-smoke.mjs |
| build | PASS | npm --prefix frontend run build |
| performance | PASS | node scripts/validate-performance-budget.mjs |

Release status: **BLOCKED pending hosted verification**.

Blockers: Central Registry owner approval; authorized HTTPS hosted preview; verified SSO configuration; consent and Registry approval for advertising/referrals/revenue.
