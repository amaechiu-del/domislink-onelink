import fs from "node:fs";
import assert from "node:assert/strict";

const evidence = JSON.parse(fs.readFileSync(new URL("../reports/release-evidence.json", import.meta.url), "utf8"));
import {validate} from "./validate-release-evidence.mjs";
for (const mutate of [e=>e.commitSha="wrong",e=>e.blockers.pop(),e=>e.commands[0].status="fail",
  e=>delete e.generatedChecksums["projection-report.json"],e=>e.reproducibility.byteIdentical=false]) {
  const copy = structuredClone(evidence);
  mutate(copy);
  assert.throws(()=>validate(copy),assert.AssertionError);
}
