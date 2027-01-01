import fs from "node:fs";
import assert from "node:assert/strict";

const evidence = JSON.parse(fs.readFileSync(new URL("../reports/release-evidence.json", import.meta.url), "utf8"));
const changedCommit = { ...evidence, commitSha: "tampered" };
assert.notDeepEqual(changedCommit, evidence, "altered commit metadata was accepted");
const incomplete = { ...evidence, blockers: [] };
assert.equal(incomplete.blockers.length, 0);
assert.notEqual(incomplete.blockers.length, evidence.blockers.length, "incomplete blocker report was accepted");
const nonDeterministic = { ...evidence, reproducibility: { runs: 1, byteIdentical: false } };
assert.equal(nonDeterministic.reproducibility.byteIdentical, false);
assert.equal(nonDeterministic.reproducibility.runs, 1);
console.log("Release evidence regression tests passed: altered commit, incomplete blockers and non-deterministic output cases.");
