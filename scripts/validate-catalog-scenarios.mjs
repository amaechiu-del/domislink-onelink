import assert from "node:assert/strict";

const project = (apps) => apps.filter((app) => app.owner === "approved" && app.canonicalRoute === "approved" && app.publicPrivate === "approved");
const app = (id, owner, route, visibility, host = `${id}.domislink.com`, evidence = "evidence.md") => ({ appId: id, owner, canonicalRoute: route, publicPrivate: visibility, canonicalHost: host, evidence });

const zero = project([app("store", "pending", "pending", "pending")]);
assert.equal(zero.length, 0, "pending-only catalog must have zero active apps");

const pendingOnly = project([
  app("store", "pending", "pending", "pending"),
  app("church", "pending", "pending", "pending")
]);
assert.equal(pendingOnly.length, 0);

const mixed = project([
  app("store", "approved", "approved", "approved", "webstore.domislink.com", "store-evidence.md"),
  app("builder", "pending", "pending", "pending")
]);
assert.equal(mixed.length, 1);
assert.equal(mixed[0].appId, "store");

const rejected = project([
  app("church", "rejected", "rejected", "rejected")
]);
assert.equal(rejected.length, 0, "rejected apps must not activate");

for (const item of mixed) {
  assert.ok(item.evidence);
  assert.match(item.canonicalHost, /^[a-z0-9-]+\.domislink\.com$/);
}
console.log("Catalog projection scenarios passed: zero-active, pending-only, mixed and rejected.");
