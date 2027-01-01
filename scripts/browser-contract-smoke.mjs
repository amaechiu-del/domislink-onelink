import fs from "node:fs";
import assert from "node:assert/strict";

const root = new URL("../frontend/", import.meta.url);
const html = fs.readFileSync(new URL("index.html", root), "utf8");
const main = fs.readFileSync(new URL("src/main.js", root), "utf8");

for (const marker of ["cards-grid", "verification-status", "main-content", "aria-label"]) {
  assert.ok(html.includes(marker), `missing browser contract marker: ${marker}`);
}
assert.ok(main.includes("target = \"_blank\""));
assert.ok(main.includes("noopener noreferrer"));
assert.ok(main.includes("verification pending"));
assert.ok(main.includes("ALLOWED_PUBLIC_HOSTS"));
assert.equal(/innerHTML\s*=/.test(main), false);
assert.equal(/href\s*=\s*["']https?:\/\/[^"']+["']/.test(main), false);
console.log("Browser contract smoke passed: public shell, generated cards, pending state and safe external links.");
