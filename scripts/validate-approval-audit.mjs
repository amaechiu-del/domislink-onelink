import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const audit = JSON.parse(fs.readFileSync(new URL("../approval-audit.json", import.meta.url), "utf8"));
const approvals = JSON.parse(fs.readFileSync(new URL("../central-registry-approvals.json", import.meta.url), "utf8"));
const allowed = new Set(audit.allowedDecisions);
const now = Date.now();
assert.equal(audit.releaseState, "blocked");
for (const requirement of audit.pendingRequirements) {
  assert.ok(requirement.responsibleApprover?.trim(), "pending item needs responsible approver");
  assert.ok(requirement.requiredEvidence?.trim(), "pending item needs required evidence");
}
for (const entry of audit.entries) {
  assert.ok(!entry.mutable, "audit entries are immutable");
  for (const field of audit.requiredFields) assert.ok(typeof entry[field] === "string" && entry[field].trim(), `missing ${field}`);
  assert.ok(allowed.has(entry.decision));
  const time = Date.parse(entry.timestamp);
  assert.ok(Number.isFinite(time) && time <= now, "timestamp must be valid and not future-dated");
  if (entry.decision === "rejected") assert.ok(entry.remediation.trim(), "rejected decision needs remediation");
  if (entry.decision === "approved") {
    const evidence = entry.evidenceRef;
    assert.ok(/^https:\/\//.test(evidence) || fs.existsSync(new URL(`../${evidence}`, import.meta.url)), "approved evidenceRef must be HTTPS or an existing repository file");
  }
}
assert.equal(approvals.releaseState, "blocked");
assert.equal(approvals.centralPay, "private");
console.log(`Remediation and evidence validation passed: ${audit.entries.length} audit entries; release blocked.`);
