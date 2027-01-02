import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("../", import.meta.url);
const snapshot = JSON.parse(fs.readFileSync(new URL("../catalog-projection-snapshot.json", import.meta.url), "utf8"));
const files = Object.keys(snapshot);
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(new URL(`../${file}`, import.meta.url))).digest("hex");
const before = Object.fromEntries(files.map((file) => [file, hash(file)]));
for (const [file, expected] of Object.entries(snapshot)) assert.equal(before[file], expected, `baseline changed: ${file}`);

const output = execFileSync(process.execPath, ["scripts/simulate-approved-catalog.mjs", "fixtures/approval-simulation.json"], { cwd: new URL("../", import.meta.url), encoding: "utf8" });
const projection = JSON.parse(output);
assert.deepEqual(projection.activeApps, ["store"]);
assert.deepEqual(projection.pendingApps, ["builder"]);
assert.deepEqual(projection.rejectedApps, ["church"]);
assert.deepEqual(projection.activeAliases, []);
const after = Object.fromEntries(files.map((file) => [file, hash(file)]));
assert.deepEqual(after, before, "simulation mutated a protected production file");
console.log("Projection audit passed: fixture simulation preserved all protected production files.");
