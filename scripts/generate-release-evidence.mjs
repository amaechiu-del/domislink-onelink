import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const reportDir = path.join(root, "reports");
fs.mkdirSync(reportDir, { recursive: true });
const hashFile = (file) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file))).digest("hex");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const commitSha = (() => { try { return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(); } catch { return "local-uncommitted"; } })();
const commands = [
  ["catalog", ["scripts/generate-approved-catalog.mjs"]],
  ["catalog-audit", ["scripts/audit-catalog-projection.mjs"]],
  ["catalog-regressions", ["scripts/validate-catalog-regressions.mjs"]],
  ["projection", ["scripts/generate-projection-artifacts.mjs"]],
  ["projection-integrity", ["scripts/validate-projection-integrity.mjs"]],
  ["projection-regressions", ["scripts/validate-projection-regressions.mjs"]],
  ["catalog-validation", ["scripts/validate-approved-catalog.mjs"]],
  ["registry", ["scripts/validate-public-registry.mjs"]],
  ["redirects", ["scripts/validate-redirect-matrix.mjs"]],
  ["release-candidate", ["scripts/validate-release-candidate.mjs"]],
  ["single-source", ["scripts/validate-single-source.mjs"]]
];
const run = () => commands.map(([name, args]) => {
  try {
    const output = execFileSync(process.execPath, args, { cwd: root, encoding: "utf8" });
    return { name, command: `node ${args.join(" ")}`, status: "pass", output: output.trim() };
  } catch (error) {
    return { name, command: `node ${args.join(" ")}`, status: "fail", output: String(error.stdout || error.message).trim() };
  }
});
const first = run();
const second = run();
const comparable = (items) => items.map(({ name, command, status, output }) => ({ name, command, status, output }));
if (JSON.stringify(comparable(first)) !== JSON.stringify(comparable(second))) throw new Error("non-deterministic command output detected");
const form = readJson("owner-decision-form.json");
const sourceFiles = ["owner-decision-form.json", "central-registry-approvals.json", "frontend/src/data/redirect-matrix.json", "release-manifest.json", "catalog-projection-snapshot.json"];
const generatedFiles = ["frontend/src/data/approved-public-catalog.json", "projection-report.json", "projection-report.md", "projection-artifact-snapshot.json"];
const evidence = {
  schemaVersion: 1,
  commitSha,
  node: process.version,
  npm: execFileSync("npm", ["--version"], { cwd: root, encoding: "utf8" }).trim(),
  commands: first,
  sourceChecksums: Object.fromEntries(sourceFiles.map((file) => [file, hashFile(file)])),
  generatedChecksums: Object.fromEntries(generatedFiles.map((file) => [file, hashFile(file)])),
  reproducibility: { runs: 2, byteIdentical: true },
  releaseState: form.releaseState,
  blockers: ["explicit Central Registry owner approvals", "authorized hosted HTTPS verification", "verified SSO issuer/client/redirect configuration", "consent and Registry approval for advertising/referrals/revenue"]
};
const json = JSON.stringify(evidence, null, 2) + "\n";
const markdown = ["# OneLink release evidence bundle", "", `- Commit: ${evidence.commitSha}`, `- Node: ${evidence.node}`, `- npm: ${evidence.npm}`, `- Release state: **${evidence.releaseState}**`, `- Reproducibility: **${evidence.reproducibility.byteIdentical ? "PASS" : "FAIL"}** (two byte-identical runs)`, "", "## Gates", "", "| Gate | Result | Command |", "|---|---|---|", ...evidence.commands.map((item) => `| ${item.name} | ${item.status.toUpperCase()} | ${item.command} |`), "", "## Blockers", "", ...evidence.blockers.map((item) => `- ${item}`), ""].join("\n");
fs.writeFileSync(path.join(reportDir, "release-evidence.json"), json);
fs.writeFileSync(path.join(reportDir, "release-evidence.md"), markdown);
fs.writeFileSync(path.join(reportDir, "release-evidence-checksums.json"), JSON.stringify({ "release-evidence.json": hashFile("reports/release-evidence.json"), "release-evidence.md": crypto.createHash("sha256").update(markdown).digest("hex") }, null, 2) + "\n");
console.log(`Release evidence generated: ${first.filter((item) => item.status === "pass").length}/${first.length} gates passed; release remains ${evidence.releaseState}.`);
