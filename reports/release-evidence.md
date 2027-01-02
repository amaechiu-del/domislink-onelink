# OneLink release evidence bundle

- Commit: b3608d7a46754e98ce3e75dda7cb4c2c9b3452bf
- Node: v24.24.0
- npm: 11.21.3
- Release state: **blocked**
- Reproducibility: **PASS** (two byte-identical runs)

## Gates

| Gate | Result | Command |
|---|---|---|
| catalog | PASS | node scripts/generate-approved-catalog.mjs |
| catalog-audit | PASS | node scripts/audit-catalog-projection.mjs |
| catalog-regressions | PASS | node scripts/validate-catalog-regressions.mjs |
| projection | PASS | node scripts/generate-projection-artifacts.mjs |
| projection-integrity | PASS | node scripts/validate-projection-integrity.mjs |
| projection-regressions | PASS | node scripts/validate-projection-regressions.mjs |
| catalog-validation | PASS | node scripts/validate-approved-catalog.mjs |
| registry | PASS | node scripts/validate-public-registry.mjs |
| redirects | PASS | node scripts/validate-redirect-matrix.mjs |
| release-candidate | PASS | node scripts/validate-release-candidate.mjs |
| single-source | PASS | node scripts/validate-single-source.mjs |

## Blockers

- explicit Central Registry owner approvals
- authorized hosted HTTPS verification
- verified SSO issuer/client/redirect configuration
- consent and Registry approval for advertising/referrals/revenue
