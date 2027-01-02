import {validate} from "./validate-release-evidence-index.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const original = JSON.parse(fs.readFileSync("release-evidence-index.json"));
for (const mutate of [
  i=>i.artifacts.pop(), i=>i.artifacts[0].path="../outside",
  i=>i.artifacts[0].sha256="wrong", i=>i.evidenceCommitSha="stale",
  i=>i.artifacts[0].evidenceCommitSha="wrong", i=>i.blockers.pop(), i=>i.releaseState="ready"
]) {
  const copy = structuredClone(original);
  mutate(copy);
  assert.throws(()=>validate(copy),assert.AssertionError);
}
console.log("7 invalid bundles rejected");
