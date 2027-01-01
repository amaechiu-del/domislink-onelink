import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const output = JSON.parse(execFileSync(process.execPath, ["scripts/simulate-approved-catalog.mjs", "fixtures/approval-simulation.json"], { encoding: "utf8" }));
assert.deepEqual(output.activeApps, ["store"]);
assert.deepEqual(output.pendingApps, ["builder"]);
assert.deepEqual(output.rejectedApps, ["church"]);
assert.deepEqual(output.activeAliases, []);
assert.equal(output.simulationOnly, true);
assert.equal(output.productionStateChanged, false);
assert.equal(output.redirectsChanged, false);

const bad = { apps: [{ appId: "bad", owner: "approved", canonicalRoute: "approved", publicPrivate: "approved", canonicalHost: "pay.domislink.com", evidenceRef: "fixtures/store-evidence.md" }] };
fs.writeFileSync("/tmp/invalid-catalog-fixture.json", JSON.stringify(bad));
assert.throws(() => execFileSync(process.execPath, ["scripts/simulate-approved-catalog.mjs", "/tmp/invalid-catalog-fixture.json"], { encoding: "utf8" }));
console.log("Catalog activation simulation passed: valid approval activates only in fixture; pending/rejected/alias/private cases stay inactive.");
