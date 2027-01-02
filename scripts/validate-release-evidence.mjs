import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const hash = (file) => crypto.createHash("sha256").update(read(file)).digest("hex");
const evidence = JSON.parse(read("reports/release-evidence.json"));
const form = JSON.parse(read("owner-decision-form.json"));
const redirects = JSON.parse(read("frontend/src/data/redirect-matrix.json"));
const catalog = JSON.parse(read("frontend/src/data/approved-public-catalog.json"));
import {execFileSync} from "node:child_process";
export function validate(record) {
assert.equal(record.commitSha,execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim());
assert.equal(record.commands.length,11);
assert.ok(record.commands.every(c=>c.status==="pass"));
assert.equal(record.blockers.length,4);
assert.ok(record.generatedChecksums["projection-report.json"]);
assert.deepEqual(record.reproducibility,{runs:2,byteIdentical:true});
}
validate(evidence);
assert.equal(evidence.releaseState, "blocked");
assert.equal(form.releaseState, "blocked");
assert.equal(catalog.releaseState, "blocked");
assert.equal(redirects.routes.some((route) => route.status === "active"), false);
assert.equal(catalog.activeAliases.length, 0);
assert.equal(evidence.reproducibility.byteIdentical, true);
assert.equal(evidence.reproducibility.runs, 2);
for (const [file, expected] of Object.entries(evidence.sourceChecksums)) assert.equal(hash(file), expected, `source checksum drift: ${file}`);
for (const [file, expected] of Object.entries(evidence.generatedChecksums)) assert.equal(hash(file), expected, `generated checksum drift: ${file}`);
console.log("Release evidence validation passed: blocked state, checksums, reproducibility and safety gates agree.");
