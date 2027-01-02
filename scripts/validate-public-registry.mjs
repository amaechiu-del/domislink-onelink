import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../frontend/", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL("src/data/public-app-registry.json", root), "utf8"));
const matrix = JSON.parse(fs.readFileSync(new URL("src/data/redirect-matrix.json", root), "utf8"));
const privateHosts = new Set(["pay.domislink.com", "sso.domislink.com", "sec.domislink.com", "analytics.domislink.com", "api.domislink.com", "dashboard.domislink.com", "admin.domislink.com"]);

assert.equal(manifest.schemaVersion, 1);
assert.ok(manifest.publicApps.length > 0);

const ids = new Set();
const routes = new Set();
for (const app of manifest.publicApps) {
  assert.match(app.appId, /^[a-z0-9-]+$/);
  assert.ok(!ids.has(app.appId), `duplicate appId: ${app.appId}`);
  ids.add(app.appId);
  assert.ok(!privateHosts.has(app.canonicalHost), `private host listed publicly: ${app.canonicalHost}`);
  assert.match(app.canonicalRoute, /^\/apps\/[a-z0-9-]+$/);
  assert.ok(!routes.has(app.canonicalRoute), `duplicate route: ${app.canonicalRoute}`);
  routes.add(app.canonicalRoute);
  assert.equal(app.sso, "not-required", "SSO must remain disabled until verified");
  for (const key of ["advertising", "referrals", "revenue"]) {
    assert.equal(app.consent[key], "registry-and-user-consent-required");
  }
  assert.equal(app.analytics, "privacy-safe-consented-events-only");
}

for (const alias of manifest.aliases) {
  assert.match(alias.host, /^(app|apps)\.domislink\.com$/);
  assert.equal(alias.status, "unverified");
  assert.equal(alias.target, null);
}
for (const route of matrix.routes) {
  assert.ok(manifest.aliases.some((a) => a.host === route.sourceHost));
  assert.equal(route.status, "proposed");
  assert.match(route.target, /^https:\/\/domislink\.com\//);
}
console.log(`Registry validation passed: ${manifest.publicApps.length} public apps; ${manifest.aliases.length} aliases remain unverified.`);
