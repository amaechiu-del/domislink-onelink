# Public app reconciliation

This manifest is a safety gate, not a deployment configuration.

## Verified

- domislink.com is the OneLink canonical host.
- app.domislink.com currently behaves as a legacy alias that redirects to apps.domislink.com.
- Central Pay, SSO, security, administration, analytics and registry services are private infrastructure.

## Pending

apps.domislink.com and app.domislink.com remain do-not-publish until every legacy app is matched to a Central Registry record and classified as public, private or retired. Finance and Property require explicit owner classification.

## Required acceptance before retirement

1. Exact URL and Registry-ID reconciliation.
2. SSO handoff validated against the existing SSO Gateway.
3. Mobile PWA, performance and security checks pass.
4. Advertising is authorized and consent-aware analytics is defined.
5. GET and HEAD redirect tests preserve path and query.
6. Central Pay and administrative backends remain absent from public output.

No DNS change or 301 promotion is authorized by this file.
