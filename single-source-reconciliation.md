# Single-source reconciliation

Authority: `owner-decision-form.json`

## Verified

- Owner decisions, Registry approvals, approval packet and release manifest all agree on `blocked`.
- All four public-app decisions remain pending; no app is eligible for approved activation.
- Both aliases remain pending and unverified.
- Redirect, SSO and monetization decisions remain pending.
- Central Pay remains private and public bundle checks pass.

## Conflicts

None structurally detected. Pending decisions are intentionally non-activating.

## Blockers

- Owner approval for app owners, routes and public/private classification.
- Explicit alias disposition and hosted redirect evidence.
- Verified SSO issuer, client and redirect URI records.
- Consent and Registry approval for advertising, referrals and revenue.
- Authorized hosted HTTPS preview.

Release remains **blocked**.
