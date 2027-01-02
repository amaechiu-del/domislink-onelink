import fs from "node:fs";
import assert from "node:assert/strict";
import {validate} from "./validate-projection-integrity.mjs";
import {loadProjection,stableJson,markdownFor,sha256} from "./projection-artifact.mjs";
const snapshot = JSON.parse(fs.readFileSync("projection-artifact-snapshot.json"));
const base=loadProjection();
const md=markdownFor(base);
assert.throws(()=>validate(stableJson(base),md+"edited",snapshot),/Markdown is stale/);
assert.throws(()=>validate(stableJson(base),md,{}),/stale checksum/);
for(const mutate of [p=>p.apps.active.push("store"),p=>p.redirects.status="active",p=>p.releaseState="ready"]){
  const copy=structuredClone(base);
  mutate(copy);
  const json=stableJson(copy);
  assert.throws(()=>validate(json,markdownFor(copy),{...snapshot,"projection-report.json":sha256(json)}),/JSON is stale/);
}
console.log("Five altered projection cases rejected");
