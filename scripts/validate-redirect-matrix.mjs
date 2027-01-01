import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../frontend/", import.meta.url);
const matrix = JSON.parse(fs.readFileSync(new URL("src/data/redirect-matrix.json", root), "utf8"));
assert.deepEqual(matrix.policy.approvedMethods, ["GET", "HEAD"]);
assert.equal(matrix.policy.preservePath, true);
assert.equal(matrix.policy.preserveQuery, true);
const seen = new Set();
for (const route of matrix.routes) {
  const key = `${route.sourceHost}${route.sourcePath}`;
  assert.ok(!seen.has(key), `duplicate redirect: ${key}`);
  seen.add(key);
  assert.match(route.sourceHost, /^(app|apps)\.domislink\.com$/);
  assert.equal(route.status, "proposed");
  const target = new URL(route.target);
  assert.equal(target.protocol, "https:");
  assert.equal(target.hostname, "domislink.com");
  assert.equal(target.pathname, "/");
  assert.equal(target.search, "");
}
assert.ok(matrix.requiredBeforeDnsChange.includes("path-query-preservation-check"));
assert.ok(matrix.requiredBeforeDnsChange.includes("loop-check"));
console.log(`Redirect matrix validation passed: ${matrix.routes.length} proposal(s); no active DNS rule.`);
