import fs from "node:fs";
import crypto from "node:crypto";

const root = new URL("../", import.meta.url);
const readJson = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const sha256 = (file) => crypto.createHash("sha256").update(fs.readFileSync(new URL(`../${file}`, import.meta.url))).digest("hex");
const evidence = readJson("reports/release-evidence.json");
const artifacts = [
  ["catalog", "frontend/src/data/approved-public-catalog.json"],
  ["projection", "projection-report.json"],
  ["approval", "owner-decision-form.json"],
  ["approval", "central-registry-approvals.json"],
  ["approval", "approval-packet.json"],
  ["redirects", "frontend/src/data/redirect-matrix.json"],
  ["security", "frontend/src/data/analytics-events.json"],
  ["security", "release-manifest.json"],
  ["performance", "frontend/performance-budget.json"],
  ["inventory", "reports/public-app-inventory.json"],
  ["reproducibility", "reports/release-evidence.json"],
  ["reproducibility", "reports/release-evidence.md"],
  ["reproducibility", "reports/release-evidence-checksums.json"],
  ["review", "final-reviewer-handoff.md"]
].map(([category, path]) => ({ category, path, sha256: sha256(path), evidenceCommitSha: evidence.commitSha }));
const index = { schemaVersion: 1, evidenceCommitSha: evidence.commitSha, releaseState: evidence.releaseState, artifacts, blockers: evidence.blockers };
fs.writeFileSync(new URL("../release-evidence-index.json", import.meta.url), JSON.stringify(index, null, 2) + "\n");
console.log(`Evidence index generated: ${artifacts.length} artifacts, release remains ${index.releaseState}.`);
