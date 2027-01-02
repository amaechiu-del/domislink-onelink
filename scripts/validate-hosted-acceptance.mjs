import {execFileSync} from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";

const approvals = JSON.parse(fs.readFileSync(new URL("../central-registry-approvals.json", import.meta.url), "utf8"));
const previewUrl = process.env.PREVIEW_URL || "";
const expectedSha = process.env.EXPECTED_SHA || "";
const allowed = new Set(["approved", "rejected", "pending"]);
for (const app of approvals.apps) {
  for (const field of ["owner", "canonicalRoute", "publicStatus", "aliasDisposition", "redirectPolicy", "sso", "advertising", "referrals", "revenue"]) {
    assert.ok(allowed.has(app[field]), `${app.appId}.${field} has invalid approval state`);
  }
}
const pending = approvals.apps.flatMap((app) => ["owner", "canonicalRoute", "publicStatus", "aliasDisposition", "redirectPolicy", "sso", "advertising", "referrals", "revenue"].filter((field) => app[field] !== "approved").map((field) => `${app.appId}.${field}`));
pending.push(...approvals.aliases.filter((alias) => alias.disposition !== "approved" || alias.redirectPolicy !== "approved" || alias.hostedVerification !== "approved").map((alias) => alias.host));
if (approvals.hostedPreview !== "approved") pending.push("hostedPreview");
if (pending.length) {
  console.error("Hosted acceptance blocked by outstanding approvals:", pending.join(", "));
  process.exit(2);
}
assert.equal(approvals.releaseState, "blocked", "Hosted checks must precede release");
assert.ok(/^https:\/\//.test(previewUrl), "PREVIEW_URL must be HTTPS");
assert.ok(/^[0-9a-f]{40}$/i.test(expectedSha), "EXPECTED_SHA must be a 40-character commit SHA");
assert.equal(expectedSha,execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),"Checkout mismatch");
const url = new URL(previewUrl);
assert.equal(url.href,url.origin+"/","Preview must be a clean origin");
assert.equal(url.origin,approvals.previewOrigin,"Preview origin lacks Registry authorization");

console.log("Approval-aware hosted acceptance inputs passed.");
