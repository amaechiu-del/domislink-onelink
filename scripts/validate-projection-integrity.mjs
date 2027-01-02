import fs from "node:fs";
import assert from "node:assert/strict";
import { loadProjection, markdownFor, sha256, stableJson } from "./projection-artifact.mjs";

const projectionJson = fs.readFileSync(new URL("../projection-report.json", import.meta.url), "utf8");
const projectionMd = fs.readFileSync(new URL("../projection-report.md", import.meta.url), "utf8");
const projection = loadProjection();
const snapshot = JSON.parse(fs.readFileSync(new URL("../projection-artifact-snapshot.json", import.meta.url)));
export function validate(json,md,sums){
  assert.equal(json, stableJson(projection), "projection JSON is stale or tampered");
  assert.equal(md, markdownFor(projection), "projection Markdown is stale or tampered");
  assert.deepEqual(sums,{"projection-report.json":sha256(json),"projection-report.md":sha256(md)},"stale checksum");
}
validate(projectionJson,projectionMd,snapshot);
assert.deepEqual(projection.apps.active,[]);
assert.equal(Object.values(projection.aliases).some(a=>a.active),false);
assert.equal(projection.releaseState, "blocked");
assert.equal(projection.redirects.status, "simulated");
assert.equal(projection.sso.active, false);
assert.equal(projection.monetization.active, false);
assert.equal(projection.privacy.centralPay, "private");
console.log("Projection integrity passed: canonical artifacts, checksums and safety state agree.");
