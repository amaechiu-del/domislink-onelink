import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), "utf8");
const json = (name) => JSON.parse(read(name));
const manifest = json("frontend/src/data/public-app-registry.json");
const inventory = json("reports/public-app-inventory.json");
const approvals = json("central-registry-approvals.json");
const packet = json("approval-packet.json");
const dashboard = read("release-dashboard.md");
const hosted = read("hosted-preview-readiness.md");

assert.equal(manifest.publicApps.length, inventory.verifiedApps.length);
for (const app of manifest.publicApps) {
  const item = inventory.verifiedApps.find((entry) => entry.appId === app.appId);
  assert.ok(item, `inventory missing ${app.appId}`);
  assert.equal(item.canonicalRoute, app.canonicalRoute);
  assert.equal(item.canonicalHost, app.canonicalHost);
  const approval = approvals.apps.find((entry) => entry.appId === app.appId);
  assert.ok(approval, `approval missing ${app.appId}`);
  assert.equal(approval.publicStatus, "pending");
}
assert.equal(packet.releaseState, "blocked");
assert.equal(approvals.releaseState, "blocked");
assert.match(dashboard, /Release state: \*\*BLOCKED/);
assert.match(hosted, /Status: BLOCKED/);
assert.match(dashboard, /Hosted preview \| Blocked/);
assert.equal(packet.transitions.every((item) => item.status === "pending"), true);
assert.equal(approvals.aliases.every((item) => item.disposition === "pending"), true);
assert.equal(approvals.centralPay, "private");
console.log("Handoff consistency validation passed: all artifacts agree on blocked state.");
