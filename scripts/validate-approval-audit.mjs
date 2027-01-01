import fs from "node:fs";
import assert from "node:assert/strict";

const audit = JSON.parse(fs.readFileSync(new URL("../approval-audit.json", import.meta.url), "utf8"));
const now = Date.now();
const decisions = new Set(audit.allowedDecisions);
assert.equal(audit.releaseState, "blocked");
for (const entry of audit.entries) {
  for (const field of audit.requiredFields) {
    assert.equal(typeof entry[field], "string");
    assert.ok(entry[field].trim().length > 0, `missing audit field: ${field}`);
  }
  assert.ok(decisions.has(entry.decision));
  const time = Date.parse(entry.timestamp);
  assert.ok(Number.isFinite(time), "audit timestamp must be valid ISO time");
  assert.ok(time <= now, "audit timestamp cannot be in the future");
  assert.ok(!entry.mutable, "audit entries must be immutable");
  if (entry.decision !== "approved") assert.equal(audit.releaseState, "blocked");
}
console.log(`Approval audit validation passed: ${audit.entries.length} entries; release blocked.`);
