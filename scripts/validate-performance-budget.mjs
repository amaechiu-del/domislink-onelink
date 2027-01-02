import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = new URL("../frontend/", import.meta.url);
const budget = JSON.parse(fs.readFileSync(new URL("performance-budget.json", root), "utf8"));
const dist = fileURLToPath(new URL("dist/", root));
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
}
assert.ok(fs.existsSync(dist), "Build dist must exist before budget validation");
walk(dist);
const jsKb = files.filter((f) => f.endsWith(".js")).reduce((n, f) => n + fs.statSync(f).size, 0) / 1024;
const cssKb = files.filter((f) => f.endsWith(".css")).reduce((n, f) => n + fs.statSync(f).size, 0) / 1024;
assert.ok(jsKb <= budget.budgets.initialJavaScriptKb, `JS budget exceeded: ${jsKb.toFixed(1)}KB`);
assert.ok(cssKb <= budget.budgets.initialCssKb, `CSS budget exceeded: ${cssKb.toFixed(1)}KB`);
console.log(`Performance budgets passed: JS ${jsKb.toFixed(1)}KB, CSS ${cssKb.toFixed(1)}KB.`);

assert.ok(!fs.existsSync(path.join(dist,"services.html")));
for(const file of files.filter(f=>/\.(js|html)$/.test(f))){
  const body=fs.readFileSync(file,"utf8").toLowerCase();
  for(const host of budget.privateHosts) assert.ok(!body.includes(host));
  assert.doesNotMatch(body,/central pay|paystack central|client_secret|access_token|services registry/);
}
