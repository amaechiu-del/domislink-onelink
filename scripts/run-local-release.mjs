import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const reportDir = path.join(root, "reports");
fs.mkdirSync(reportDir, { recursive: true });
const startedAt = new Date().toISOString();
const commands = [
  ["registry", ["scripts/validate-public-registry.mjs"]],
  ["redirects", ["scripts/validate-redirect-matrix.mjs"]],
  ["release", ["scripts/validate-release-candidate.mjs"]],
  ["browser-contract", ["scripts/browser-contract-smoke.mjs"]],
];
const results = [];
for (const [name, args] of commands) {
  try {
    const output = execFileSync(process.execPath, args, { cwd: root, encoding: "utf8" });
    results.push({ name, command: `node ${args.join(" ")}`, status: "pass", output: output.trim() });
  } catch (error) {
    results.push({ name, command: `node ${args.join(" ")}`, status: "fail", output: String(error.stdout || error.message).trim() });
  }
}
try {
  const output = execFileSync("npm", ["run", "build"], { cwd: path.join(root, "frontend"), encoding: "utf8" });
  results.push({ name: "build", command: "npm --prefix frontend run build", status: "pass", output: output.trim() });
} catch (error) {
  results.push({ name: "build", command: "npm --prefix frontend run build", status: "fail", output: String(error.stdout || error.message).trim() });
}
try {
  const output = execFileSync(process.execPath, ["scripts/validate-performance-budget.mjs"], { cwd: root, encoding: "utf8" });
  results.push({ name: "performance", command: "node scripts/validate-performance-budget.mjs", status: "pass", output: output.trim() });
} catch (error) {
  results.push({ name: "performance", command: "node scripts/validate-performance-budget.mjs", status: "fail", output: String(error.stdout || error.message).trim() });
}
const evidence = {
  generatedAt: new Date().toISOString(),
  startedAt,
  commitSha: process.env.GITHUB_SHA || "local-uncommitted",
  node: process.version,
  npm: execFileSync("npm", ["--version"], { encoding: "utf8" }).trim(),
  platform: os.platform(),
  commands: results,
  releaseStatus: results.every((item) => item.status === "pass") ? "blocked-pending-hosted-verification" : "failed-local-gates",
  blockers: ["Central Registry owner approval", "authorized HTTPS hosted preview", "verified SSO configuration", "consent and Registry approval for advertising/referrals/revenue"]
};
fs.writeFileSync(path.join(reportDir, "local-release-evidence.json"), JSON.stringify(evidence, null, 2) + "\n");
const markdown = [
  "# OneLink local release evidence",
  "",
  `Generated: ${evidence.generatedAt}`,
  `Commit: ${evidence.commitSha}`,
  `Node: ${evidence.node}`,
  `npm: ${evidence.npm}`,
  "",
  "| Gate | Result | Command |",
  "|---|---|---|",
  ...results.map((item) => `|${item.name}|${item.status.toUpperCase()}|${item.command}|`),
  "",
  `Release status: **${evidence.releaseStatus}**`,
  "",
  "Blockers:",
  ...evidence.blockers.map((item) => `- ${item}`)
].join("\n") + "\n";
fs.writeFileSync(path.join(reportDir, "local-release-evidence.md"), markdown);
console.log(markdown);
