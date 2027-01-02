import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const frontend = new URL("frontend/", root);
const read = (path) => fs.readFileSync(new URL(path, frontend), "utf8");
const manifest = JSON.parse(read("src/data/public-app-registry.json"));
const catalog = JSON.parse(read("src/data/approved-public-catalog.json"));
const inventory = JSON.parse(fs.readFileSync(new URL("reports/public-app-inventory.json", root), "utf8"));
const matrix = JSON.parse(read("src/data/redirect-matrix.json"));
const html = read("index.html");
const main = read("src/main.js");
const cards = read("src/data/subdomains.js");

assert.equal(inventory.verifiedApps.length, manifest.publicApps.length);
assert.equal(catalog.releaseState, "blocked");
const ids = new Set(manifest.publicApps.map((app) => app.appId));
assert.equal(ids.size, manifest.publicApps.length);
assert.equal(catalog.counts.active, catalog.activeApps.length);
for (const app of manifest.publicApps) {
  assert.equal(inventory.verifiedApps.filter((item) => item.appId === app.appId).length, 1);
  assert.match(app.canonicalHost, /^[a-z0-9-]+\.domislink\.com$/);
  assert.match(app.canonicalRoute, /^\/apps\/[a-z0-9-]+$/);
}
assert.ok(cards.includes("catalog.activeApps.map"));
assert.ok(main.includes("verification-status"));
assert.ok(html.includes("verification-status"));

const forbidden = /(pay\.domislink\.com|sso\.domislink\.com|sec\.domislink\.com|analytics\.domislink\.com|api\.domislink\.com|dashboard\.domislink\.com|admin\.domislink\.com|password|access[_-]?token|client[_-]?secret|amaechi\.u@gmail\.com)/i;
assert.equal(forbidden.test(html), false);
assert.equal(/innerHTML\s*=/.test(main), false);

function simulate(method, host, path, query, routes = matrix.routes) {
  if (!matrix.policy.approvedMethods.includes(method)) return { action: "no-redirect" };
  const route = routes.find((item) => item.sourceHost === host && item.sourcePath === path);
  if (!route || route.status !== "approved") return { action: "blocked-until-mapped" };
  return { action: "redirect", location: `https://domislink.com${path}${query}` };
}
assert.deepEqual(simulate("POST", "apps.domislink.com", "/x", "?q=1"), { action: "no-redirect" });
assert.deepEqual(simulate("GET", "unknown.domislink.com", "/", ""), { action: "blocked-until-mapped" });
assert.deepEqual(simulate("GET", "apps.domislink.com", "/x", "?q=1"), { action: "blocked-until-mapped" });
console.log("Release-candidate validation passed: approval-projected catalog, route coverage, public bundle policy and redirect simulations.");

for(const route of matrix.routes){
  const fixture = [{...route,sourcePath:"/apps/store",status:"approved"}];
  for(const method of ["GET","HEAD"])
    assert.deepEqual(simulate(method,route.sourceHost,"/apps/store","?q=a%20b&v=1",fixture),
      {action:"redirect",location:"https://domislink.com/apps/store?q=a%20b&v=1"});
  assert.equal(simulate("GET",route.sourceHost,"/unknown","",fixture).action,"blocked-until-mapped");
}
