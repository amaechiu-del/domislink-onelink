import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL("../release-manifest.json", import.meta.url), "utf8"));
const baseline = JSON.parse(fs.readFileSync(new URL("../release-baseline.json", import.meta.url), "utf8"));
const approvals = JSON.parse(fs.readFileSync(new URL("../central-registry-approvals.json", import.meta.url), "utf8"));
const audit = JSON.parse(fs.readFileSync(new URL("../approval-audit.json", import.meta.url), "utf8"));

assert.equal(manifest.releaseState, "blocked");
assert.equal(baseline.immutable, true);
assert.equal(manifest.immutableBaselineSha, baseline.baselineSha);
assert.equal(approvals.releaseState, "blocked");
assert.equal(audit.releaseState, "blocked");
assert.equal(approvals.centralPay, "private");
assert.ok(manifest.protectedChanges.privateServices === "public-reference-prohibited");

const frontendRoot = new URL("../frontend/", import.meta.url);
const files = ["index.html", "src/main.js", "src/data/subdomains.js", "src/data/public-app-registry.json"];
for (const file of files) {
  const content = fs.readFileSync(new URL(file, frontendRoot), "utf8");
  for (const pattern of [/pay\.domislink\.com/i, /sso\.domislink\.com/i, /api\.domislink\.com/i, /access[_-]?token/i, /client[_-]?secret/i, /amaechi\.u@gmail\.com/i]) {
    assert.equal(pattern.test(content), false, `forbidden public reference in ${file}`);
  }
}
console.log("Change-control validation passed: immutable baseline preserved and release blocked.");
