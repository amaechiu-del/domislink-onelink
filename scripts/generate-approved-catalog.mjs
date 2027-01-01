import fs from "node:fs";

const root = new URL("../", import.meta.url);
const form = JSON.parse(fs.readFileSync(new URL("../owner-decision-form.json", import.meta.url), "utf8"));
const manifest = JSON.parse(fs.readFileSync(new URL("../frontend/src/data/public-app-registry.json", import.meta.url), "utf8"));
const approved = new Set(form.apps.filter((app) => app.owner === "approved" && app.canonicalRoute === "approved" && app.publicPrivate === "approved").map((app) => app.appId));
const activeApps = manifest.publicApps.filter((app) => approved.has(app.appId));
const pendingAppIds = form.apps.filter((app) => !approved.has(app.appId) && app.publicPrivate !== "rejected").map((app) => app.appId);
const rejectedAppIds = form.apps.filter((app) => app.publicPrivate === "rejected").map((app) => app.appId);
const aliases = Object.entries(form.aliases).filter(([, value]) => value === "approved").map(([host]) => host);
const output = {
  schemaVersion: 1,
  source: "owner-decision-form.json",
  releaseState: "blocked",
  activeApps,
  pendingAppIds,
  rejectedAppIds,
  activeAliases: aliases,
  counts: { active: activeApps.length, pending: pendingAppIds.length, rejected: rejectedAppIds.length }
};
fs.writeFileSync(new URL("../frontend/src/data/approved-public-catalog.json", import.meta.url), JSON.stringify(output, null, 2) + "\n");
console.log(`Approved catalog generated: ${activeApps.length} active, ${pendingAppIds.length} pending, ${rejectedAppIds.length} rejected.`);
