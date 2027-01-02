import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const run = (fixture) => {
  fs.writeFileSync("/tmp/catalog-regression.json", JSON.stringify(fixture));
  return () => execFileSync(process.execPath, ["scripts/simulate-approved-catalog.mjs", "/tmp/catalog-regression.json"], { encoding: "utf8" });
};
assert.throws(run({ apps: [{ appId: "missing", owner: "approved", canonicalRoute: "approved", publicPrivate: "approved", canonicalHost: "missing.domislink.com" }] }));
assert.throws(run({ apps: [{ appId: "private", owner: "approved", canonicalRoute: "approved", publicPrivate: "approved", canonicalHost: "pay.domislink.com", evidenceRef: "fixtures/store-evidence.md" }] }));
assert.throws(run({ apps: [
  { appId: "one", owner: "approved", canonicalRoute: "approved", publicPrivate: "approved", route: "same", canonicalHost: "one.domislink.com", evidenceRef: "fixtures/store-evidence.md" },
  { appId: "two", owner: "approved", canonicalRoute: "approved", publicPrivate: "approved", route: "same", canonicalHost: "two.domislink.com", evidenceRef: "fixtures/store-evidence.md" }
] }));
const pending = JSON.parse(execFileSync(process.execPath, ["scripts/simulate-approved-catalog.mjs", "fixtures/approval-simulation.json"], { encoding: "utf8" }));
assert.deepEqual(pending.activeAliases, []);
assert.ok(pending.pendingApps.includes("builder"));
assert.ok(pending.rejectedApps.includes("church"));
console.log("Projection regression tests passed: evidence, private host, duplicate route, pending alias and rejected remediation cases.");
