import fs from "node:fs";

const root = new URL("../", import.meta.url);
const readJson = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const form = readJson("owner-decision-form.json");
const catalog = readJson("frontend/src/data/approved-public-catalog.json");
const evidence = readJson("reports/release-evidence.json");
const lines = [
  "# OneLink reviewer handoff",
  "",
  "## Verified progress",
  "",
  `- Evidence bundle gates: ${evidence.commands.filter((item) => item.status === "pass").length}/${evidence.commands.length} passed.`,
  `- Public catalog: ${catalog.counts.active} active, ${catalog.counts.pending} pending, ${catalog.counts.rejected} rejected.`,
  "- Projection, checksum, redirect, privacy and performance artifacts are linked in release-evidence-index.json.",
  "- Central Pay and administrative services remain private.",
  "",
  "## Pending approvals",
  "",
  ...form.apps.filter((app) => app.owner !== "approved" || app.canonicalRoute !== "approved" || app.publicPrivate !== "approved").map((app) => `- ${app.appId}: owner, route and public/private classification remain ${app.owner}.`),
  "- apps.domislink.com: disposition and hosted verification pending.",
  "- app.domislink.com: disposition and hosted verification pending.",
  "",
  "## Rejected or unresolved items",
  "",
  "- No app is rejected in the current owner decision form; all four app decisions remain pending.",
  "- No alias is verified and no redirect is active.",
  "",
  "## Hosted-preview requirements",
  "",
  "- Owner-approved non-production HTTPS preview URL and expected commit SHA.",
  "- Browser verification for assets, console errors, mixed content, mobile layout and external-link safety.",
  "- Offline/service-worker acceptance and path/query redirect simulation.",
  "",
  "## Exact release blockers",
  "",
  ...evidence.blockers.map((item) => `- ${item}`),
  "",
  "Release state: **blocked**. No merge, deployment, DNS change or service activation is authorized by this handoff.",
  ""
];
fs.writeFileSync(new URL("../release-reviewer-handoff.md", import.meta.url), lines.join("\n"));
console.log("Reviewer handoff generated: release remains blocked.");
