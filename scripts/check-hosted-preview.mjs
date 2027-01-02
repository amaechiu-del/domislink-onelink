import fs from "node:fs";
import assert from "node:assert/strict";

const previewUrl = process.env.PREVIEW_URL;
assert.ok(previewUrl && /^https:\/\//.test(previewUrl), "PREVIEW_URL must be HTTPS");
const response = await fetch(previewUrl, { redirect: "manual" });
assert.ok(response.status === 200, `preview returned HTTP ${response.status}`);
const html = await response.text();
const expected = fs.readFileSync("frontend/dist/index.html","utf8");
assert.equal(html,expected,"Hosted HTML differs from the reviewed build");
const assets = [...expected.matchAll(/(?:src|href)="(\/assets\/[-.\w]+)"/g)].map(match=>match[1]);
assert.ok(assets.length>0);
for (const asset of [...assets,"/onelink-sw.js","/manifest.webmanifest","/onelink.svg"]) {
  const result = await fetch(new URL(asset,previewUrl),{redirect:"error"});
  assert.equal(result.status,200);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),fs.readFileSync("frontend/dist"+asset));
}
for (const pattern of [/pay\.domislink\.com/i, /sso\.domislink\.com/i, /api\.domislink\.com/i, /access[_-]?token/i, /client[_-]?secret/i, /amaechi\.u@gmail\.com/i]) {
  assert.equal(pattern.test(html), false, `forbidden public content: ${pattern}`);
}
assert.equal(/http:\/\//i.test(html), false, "mixed-content URL found in preview HTML");
console.log(`Hosted public shell check passed: HTTP ${response.status}; browser-level checks remain required by the preview runner.`);
