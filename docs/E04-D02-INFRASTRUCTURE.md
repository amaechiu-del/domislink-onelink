# E04-D0.2 infrastructure preparation
Plan only. No provisioning, migrations, registration or deployment authorized.
Run node --test tests/onelink-infrastructure-plan.test.mjs.
The offline prepareInfrastructure function accepts a complete account inventory (accountId, environment, execute:false, paid:false, completeInventory:true, observedAt in epoch milliseconds, databases with name and uuid, workers as names). Inventory assertions are not authenticated evidence. Obtain fresh authenticated inventory and independently verify free quotas and ownership before approval.
Targets:
- domislink-onelink-staging / domislink-onelink-staging-db / AUTH_DB
- domislink-services-registry-staging / domislink-services-registry-staging-db / DB
Never reuse gateway, Church, Pay or other application databases. Existing names require ownership review. Missing IDs remain null; no deployable configuration is generated.
Next gate: separately approve creation after quota review; capture actual UUIDs, verify application migration manifests and Worker entrypoints, then prepare exact staging-only Wrangler configurations with no production routes. Separate approvals for migrations, bootstrap and deployment. No automatic execution.
