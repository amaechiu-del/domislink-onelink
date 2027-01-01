import fs from "node:fs";

const fixturePath = process.argv[2];
if (!fixturePath) throw new Error("Usage: node scripts/simulate-approved-catalog.mjs <fixture.json>");
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const active = [];
const rejected = [];
const pending = [];
const routes = new Set();
for (const app of fixture.apps) {
  const state = [app.owner, app.canonicalRoute, app.publicPrivate];
  if (state.every((value) => value === "approved")) {
    if (!/^[-a-z0-9]+\.domislink\.com$/.test(app.canonicalHost)) throw new Error(`invalid host: ${app.appId}`);
    if (!app.evidenceRef || !fs.existsSync(app.evidenceRef)) throw new Error(`missing evidence: ${app.appId}`);
    if (routes.has(app.canonicalRoute)) throw new Error(`duplicate route: ${app.appId}`);
    routes.add(app.canonicalRoute);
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
