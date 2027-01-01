# Catalog projection audit

Production-safe snapshot:
- Catalog SHA-256: 40bdf33af0fd0dfbcf34a4f16061e4957102f1277587efb0228d7bf5ceee6dae
- Owner form, Registry approvals, redirect matrix and release manifest are checksum-locked.

Simulation result:
- Active fixture apps: Store
- Pending fixture apps: Builder
- Rejected fixture apps: Church
- Active aliases: 0
- Protected production files mutated: no

Regression cases passed:
- missing evidence;
- private host;
- duplicate route;
- pending alias;
- rejected app;
- unexpected redirect activation.

Release remains blocked.
