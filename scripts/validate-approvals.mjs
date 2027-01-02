import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const approvals = JSON.parse(fs.readFileSync(new URL("central-registry-approvals.json", root), "utf8"));
const allowed = new Set(["approved", "rejected", "pending"]);
const fields = ["owner", "canonicalRoute", "publicStatus", "aliasDisposition", "redirectPolicy", "sso", "advertising", "referrals", "revenue"];
assert.equal(approvals.status, "pending");
assert.equal(approvals.releaseState, "blocked");
for (const app of approvals.apps) {
  for (const field of fields) assert.ok(allowed.has(app[field]), `${app.appId}.${field} must be approved, rejected or pending`);
  assert.notEqual(app.sso, "active", "SSO cannot be active in pending approval state");
  for (const field of ["advertising", "referrals", "revenue"]) assert.notEqual(app[field], "active");
}
for (const alias of approvals.aliases) {
  assert.equal(alias.disposition, "pending");
  assert.equal(alias.redirectPolicy, "pending");
  assert.equal(alias.hostedVerification, "pending");
}
assert.equal(approvals.hostedPreview, "pending");
assert.equal(approvals.centralPay, "private");
console.log("Approval control validation passed: all decisions explicit and release blocked.");
