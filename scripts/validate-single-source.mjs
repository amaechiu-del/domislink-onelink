import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const read = (name) => JSON.parse(fs.readFileSync(new URL(name, root), "utf8"));
const form = read("owner-decision-form.json");
const registry = read("central-registry-approvals.json");
const packet = read("approval-packet.json");
const manifest = read("release-manifest.json");
assert.equal(form.releaseState, "blocked");
assert.equal(registry.releaseState, "blocked");
assert.equal(packet.releaseState, "blocked");
assert.equal(manifest.releaseState, "blocked");
assert.equal(form.centralPay, "private");
assert.equal(registry.centralPay, "private");

const registryById = new Map(registry.apps.map((app) => [app.appId, app]));
for (const app of form.apps) {
  const other = registryById.get(app.appId);
  assert.ok(other, `Registry missing ${app.appId}`);
  if (app.owner === "approved") assert.equal(other.owner, "approved");
  if (app.canonicalRoute === "approved") assert.equal(other.canonicalRoute, "approved");
  if (app.publicPrivate === "approved") assert.equal(other.publicStatus, "approved");
  if ([app.owner, app.canonicalRoute, app.publicPrivate].some((value) => value === "pending")) {
    assert.notEqual(other.publicStatus, "active", `${app.appId} cannot be active while owner decision is pending`);
  }
}
for (const host of Object.keys(form.aliases)) {
  const alias = registry.aliases.find((item) => item.host === host);
  assert.ok(alias, `Registry missing alias ${host}`);
  if (form.aliases[host] === "pending") assert.notEqual(alias.disposition, "active");
}
const frontend = new URL("../frontend/", import.meta.url);
for (const file of ["index.html", "src/main.js", "src/data/subdomains.js", "src/data/public-app-registry.json"]) {
  const content = fs.readFileSync(new URL(file, frontend), "utf8");
  for (const pattern of [/pay\.domislink\.com/i, /sso\.domislink\.com/i, /api\.domislink\.com/i, /access[_-]?token/i, /client[_-]?secret/i]) {
    assert.equal(pattern.test(content), false, `private reference in ${file}`);
  }
}
console.log("Single-source reconciliation passed: owner form governs activation and release remains blocked.");
