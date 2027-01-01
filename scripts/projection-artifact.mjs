import fs from "node:fs";
import crypto from "node:crypto";

const root = new URL("../", import.meta.url);
const readJson = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

export const canonicalize = (value) => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  return value;
};

export const stableJson = (value) => JSON.stringify(canonicalize(value), null, 2) + "\n";
export const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

export function buildProjection({ form, manifest, redirects }) {
  const approved = new Set(form.apps.filter((app) => app.owner === "approved" && app.canonicalRoute === "approved" && app.publicPrivate === "approved").map((app) => app.appId));
  const active = manifest.publicApps.filter((app) => approved.has(app.appId));
  const pending = form.apps.filter((app) => !approved.has(app.appId) && app.publicPrivate !== "rejected").map((app) => app.appId);
  const rejected = form.apps.filter((app) => app.publicPrivate === "rejected").map((app) => app.appId);
  const manifestIds = new Set(manifest.publicApps.map((app) => app.appId));
  const excluded = ["Central Pay", "Sec", "SSO administration", "Registry administration", "analytics administration", "backend services"];
  return {
    schemaVersion: 1,
    source: "owner-decision-form.json",
    releaseState: form.releaseState,
    apps: { active: active.map((app) => app.appId), pending, rejected, excluded },
    aliases: Object.fromEntries(Object.entries(form.aliases).map(([host, status]) => [host, { status, active: status === "approved" }])),
    redirects: { status: redirects.routes.some((route) => route.status === "active") ? "active" : "simulated", approvedMethods: redirects.policy.approvedMethods, preservePath: redirects.policy.preservePath, preserveQuery: redirects.policy.preserveQuery },
    sso: { issuer: form.sso.issuer, client: form.sso.client, redirectUris: form.sso.redirectUris, active: false },
    monetization: { ...form.monetization, active: false },
    privacy: { analytics: "privacy-safe-consented-events-only", centralPay: form.centralPay },
    blockers: [
      ...form.apps.filter((app) => !approved.has(app.appId)).map((app) => `owner approval pending or rejected: ${app.appId}`),
      ...Object.entries(form.aliases).filter(([, status]) => status !== "approved").map(([host]) => `alias unverified: ${host}`),
      "hosted HTTPS verification required"
    ],
    consistency: { allFormAppsKnownToManifest: form.apps.every((app) => manifestIds.has(app.appId)), releaseBlocked: form.releaseState === "blocked" }
  };
}

export function loadProjection() {
  return buildProjection({ form: readJson("owner-decision-form.json"), manifest: readJson("frontend/src/data/public-app-registry.json"), redirects: readJson("frontend/src/data/redirect-matrix.json") });
}

export function markdownFor(projection) {
  const lines = ["# Projection artifact report", "", `- Release state: **${projection.releaseState}**`, `- Active apps: ${projection.apps.active.length}`, `- Pending apps: ${projection.apps.pending.length}`, `- Rejected apps: ${projection.apps.rejected.length}`, `- Active aliases: ${Object.values(projection.aliases).filter((alias) => alias.active).length}`, `- Redirect state: **${projection.redirects.status}**`, `- SSO active: **${projection.sso.active}**`, `- Monetization active: **${projection.monetization.active}**`, "", "## Excluded from public catalog", "", ...projection.apps.excluded.map((item) => `- ${item}`), "", "## Blockers", "", ...projection.blockers.map((item) => `- ${item}`), ""];
  return lines.join("\n");
}
