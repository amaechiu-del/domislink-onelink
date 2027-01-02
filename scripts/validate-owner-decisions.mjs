import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const form = JSON.parse(fs.readFileSync(new URL("owner-decision-form.json", root), "utf8"));
const allowed = new Set(form.allowedValues);
const check = (value, label) => assert.ok(allowed.has(value), `${label} must be approved, rejected or pending`);
assert.equal(form.releaseState, "blocked");
for (const app of form.apps) {
  check(app.owner, `${app.appId}.owner`);
  check(app.canonicalRoute, `${app.appId}.canonicalRoute`);
  check(app.publicPrivate, `${app.appId}.publicPrivate`);
}
for (const [key, value] of Object.entries(form.aliases)) check(value, `alias.${key}`);
for (const [key, value] of Object.entries(form.redirects)) check(value, `redirect.${key}`);
for (const [key, value] of Object.entries(form.sso)) check(value, `sso.${key}`);
for (const [key, value] of Object.entries(form.monetization)) check(value, `monetization.${key}`);
assert.equal(form.centralPay, "private");
console.log("Owner decision freeze passed: explicit decisions required and release remains blocked.");
