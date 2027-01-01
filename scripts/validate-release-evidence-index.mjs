import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const hash = (file) => crypto.createHash("sha256").update(read(file)).digest("hex");
const index = JSON.parse(read("release-evidence-index.json"));
const evidence = JSON.parse(read("reports/release-evidence.json"));
const form = JSON.parse(read("owner-decision-form.json"));
const catalog = JSON.parse(read("frontend/src/data/approved-public-catalog.json"));
assert.equal(index.evidenceCommitSha, evidence.commitSha, "evidence commit mismatch");
assert.equal(index.releaseState, evidence.releaseState, "index/evidence release state mismatch");
assert.equal(index.releaseState, form.releaseState, "index/owner release state mismatch");
assert.equal(index.releaseState, "blocked");
assert.ok(index.artifacts.length >= 10);
for (const artifact of index.artifacts) {
  assert.ok(!artifact.path.startsWith("/"), `invalid absolute artifact path: ${artifact.path}`);
  assert.equal(artifact.evidenceCommitSha, evidence.commitSha, `artifact commit mismatch: ${artifact.path}`);
  assert.equal(hash(artifact.path), artifact.sha256, `artifact checksum mismatch: ${artifact.path}`);
}
assert.equal(catalog.activeAliases.length, 0);
assert.equal(catalog.releaseState, "blocked");
assert.equal(index.blockers.length >= 3, true);
console.log(`Evidence index validation passed: ${index.artifacts.length} linked artifacts, blocked release, checksums and commit state agree.`);
