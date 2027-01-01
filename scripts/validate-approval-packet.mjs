import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const packet = JSON.parse(fs.readFileSync(new URL("approval-packet.json", root), "utf8"));
const approvals = JSON.parse(fs.readFileSync(new URL("central-registry-approvals.json", root), "utf8"));
const allowedStates = new Set(["blocked", "preview-only", "ready-after-hosted-verification"]);
const allowedDecision = new Set(["approved", "rejected", "pending"]);

assert.ok(allowedStates.has(packet.releaseState));
assert.equal(packet.releaseState, "blocked");
for (const app of approvals.apps) {
  for (const field of ["owner", "canonicalRoute", "publicStatus", "aliasDisposition", "redirectPolicy", "sso", "advertising", "referrals", "revenue"]) {
    assert.ok(allowedDecision.has(app[field]));
  }
}
for (const transition of packet.transitions) {
  assert.ok(allowedStates.has(transition.from));
  assert.ok(allowedStates.has(transition.to));
  if (transition.status === "approved") {
    assert.ok(transition.approver && transition.reason && transition.timestamp, "approved transitions require audit fields");
  } else {
    assert.equal(transition.status, "pending");
  }
}
assert.equal(approvals.centralPay, "private");
assert.equal(approvals.releaseState, "blocked");
console.log("Approval packet validation passed: state blocked and transitions auditable.");
