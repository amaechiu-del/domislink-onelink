# Local preview evidence

Run from the repository root:

1. `node scripts/validate-public-registry.mjs`
2. `node scripts/validate-redirect-matrix.mjs`
3. `node scripts/validate-release-candidate.mjs`
4. `node scripts/browser-contract-smoke.mjs`
5. `npm --prefix frontend ci`
6. `npm --prefix frontend run build`
7. `node scripts/validate-performance-budget.mjs`
8. `npm --prefix frontend run preview -- --host 127.0.0.1`

The hosted workflow is manual and requires an owner-approved HTTPS preview URL. It does not deploy or change DNS.
