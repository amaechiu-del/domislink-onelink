import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const form = JSON.parse(fs.readFileSync(new URL("../owner-decision-form.json", import.meta.url), "utf8"));
const catalog = JSON.parse(fs.readFileSync(new URL("../frontend/src/data/approved-public-catalog.json", import.meta.url), "utf8"));
assert.equal(catalog.releaseState, "blocked");
for (const app of catalog.activeApps) {
  const decision = form.apps.find((item) => item.appId === app.appId);
  assert.ok(decision);
  assert.equal(decision.owner, "approved");
  assert.equal(decision.canonicalRoute, "approved");
  assert.equal(decision.publicPrivate, "approved");
  assert.match(app.canonicalHost, /^[a-z0-9-]+\.domislink\.com$/);
}
assert.equal(catalog.activeAliases.length, 0, "aliases cannot activate before hosted approval");
assert.equal(catalog.counts.active, catalog.activeApps.length);
assert.equal(catalog.counts.pending, catalog.pendingAppIds.length);
assert.equal(catalog.counts.rejected, catalog.rejectedAppIds.length);
console.log(`Approved catalog validation passed: ${catalog.counts.active} active, ${catalog.counts.pending} pending, ${catalog.counts.rejected} rejected.`);
