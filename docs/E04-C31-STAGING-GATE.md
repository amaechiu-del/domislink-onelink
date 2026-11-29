# E04-C3.1-G staging execution gate

Do not deploy or apply remote SQL from this branch until all gates pass.

- Verify CI at exact branch HEAD in OneLink and Church.
- Confirm existing OneLink staging Worker and an application-owned staging D1 by authenticated inventory. Never bind the application Worker directly to the central identity D1.
- Confirm the gateway issuer and the exact callback /api/auth/callback on the approved OneLink staging origin.
- Use staging-auth.mjs as the entrypoint; AUTH_DB is application-owned. DEPLOYMENT_ENV must be staging.
- Apply d1-auth-schema.sql to local simulated D1 first; remote application schema requires separate authorization.
- The gateway client registration and REGISTRY_ACCESS_GRANTS remain gateway-owned. Do not expose direct gateway D1 writes from this Worker or infer admin from email.
- Require an explicit administrator grant and audited registration mechanism before remote registration. No public registration endpoint exists yet.
- Run Wrangler deploy --dry-run using a reviewed staging-only config with existing resource IDs. No routes, paid resources, or production bindings.
- Verify login, callback, session, logout, replay and reader/admin/ungranted cases before release.
- Local logout revokes only the application session; gateway refresh-token revocation is a separate acceptance gate.
