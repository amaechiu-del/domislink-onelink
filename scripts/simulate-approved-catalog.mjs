import fs from "node:fs";

const fixturePath = process.argv[2];
if (!fixturePath) throw new Error("Usage: node scripts/simulate-approved-catalog.mjs <fixture.json>");
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const privateHosts = new Set(["pay.domislink.com", "sso.domislink.com", "sec.domislink.com", "analytics.domislink.com", "api.domislink.com", "dashboard.domislink.com", "admin.domislink.com"]);
const active = [];
const rejected = [];
const pending = [];
const routes = new Set();
for (const app of fixture.apps) {
  const state = [app.owner, app.canonicalRoute, app.publicPrivate];
  if (state.every((value) => value === "approved")) {
    if (!/^[-a-z0-9]+\.domislink\.com$/.test(app.canonicalHost) || privateHosts.has(app.canonicalHost)) throw new Error(`invalid or private host: ${app.appId}`);
    if (!app.evidenceRef || !fs.existsSync(app.evidenceRef)) throw new Error(`missing evidence: ${app.appId}`);
    const route = app.route ?? app.appId;
    if (routes.has(route)) throw new Error(`duplicate route: ${app.appId}`);
    routes.add(route);
    active.push(app);
  } else if (state.some((value) => value === "rejected")) rejected.push(app.appId);
  else pending.push(app.appId);
}
console.log(JSON.stringify({
  simulationOnly: true,
  activeApps: active.map((app) => app.appId),
  pendingApps: pending,
  rejectedApps: rejected,
  activeAliases: [],
  productionStateChanged: false,
  redirectsChanged: false
}, null, 2));
