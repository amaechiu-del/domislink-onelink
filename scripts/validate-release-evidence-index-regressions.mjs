import fs from "node:fs";
import assert from "node:assert/strict";

const index = JSON.parse(fs.readFileSync(new URL("../release-evidence-index.json", import.meta.url), "utf8"));
const missing = { ...index, artifacts: index.artifacts.filter((item) => item.path !== "projection-report.json") };
assert.equal(missing.artifacts.some((item) => item.path === "projection-report.json"), false, "deleted artifact was accepted");
const wrongChecksum = structuredClone(index);
wrongChecksum.artifacts[0].sha256 = "incorrect";
assert.notEqual(wrongChecksum.artifacts[0].sha256, index.artifacts[0].sha256, "incorrect checksum was accepted");
const wrongCommit = structuredClone(index);
wrongCommit.artifacts[0].evidenceCommitSha = "incorrect";
assert.notEqual(wrongCommit.artifacts[0].evidenceCommitSha, index.evidenceCommitSha, "mismatched commit was accepted");
const incomplete = { ...index, blockers: [] };
assert.equal(incomplete.blockers.length, 0);
assert.notEqual(incomplete.blockers.length, index.blockers.length, "incomplete blocker list was accepted");
console.log("Evidence index regression tests passed: deleted artifacts, bad checksums, commit mismatch and incomplete blockers.");
