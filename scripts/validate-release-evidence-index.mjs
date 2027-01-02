import assert from "node:assert/strict";
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {index as expected} from "./generate-release-evidence-index.mjs";
const read = file => JSON.parse(fs.readFileSync(file,"utf8"));
const head = execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
export function validate(index) {
  assert.equal(index.evidenceCommitSha,head,"wrong checkout");
  assert.equal(index.releaseState,"blocked");
  assert.deepEqual(index.blockers,[
    "explicit Central Registry owner approvals","authorized hosted HTTPS verification",
    "verified SSO issuer/client/redirect configuration","consent and Registry approval for advertising/referrals/revenue"
  ],"missing release blocker");
  assert.deepEqual(index.artifacts, expected.artifacts,"required paths, SHA or checksums differ");
}
validate(read("release-evidence-index.json"));
const evidence = read("reports/release-evidence.json");
assert.equal(evidence.commands.length,11);
assert.ok(evidence.commands.every(c=>c.status==="pass"));
const sums = read("reports/release-evidence-checksums.json");
for (const file of ["release-evidence.json","release-evidence.md"])
  assert.equal(sums[file],expected.artifacts.find(a=>a.path==="reports/"+file).sha256);
for (const file of ["release-manifest.json","owner-decision-form.json","central-registry-approvals.json","approval-packet.json"])
  assert.equal(read(file).releaseState,"blocked");
const catalog = read("frontend/src/data/approved-public-catalog.json");
assert.deepEqual(catalog.activeApps,[]);
assert.deepEqual(catalog.activeAliases,[]);
assert.ok(read("frontend/src/data/redirect-matrix.json").routes.every(r=>r.status==="proposed"));
assert.equal(read("frontend/src/data/analytics-events.json").default,"disabled-until-consent");
console.log("Validated frozen release against "+head);
