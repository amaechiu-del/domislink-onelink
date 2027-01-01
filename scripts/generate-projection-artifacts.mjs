import fs from "node:fs";
import { loadProjection, markdownFor, stableJson } from "./projection-artifact.mjs";

const projection = loadProjection();
fs.writeFileSync(new URL("../projection-report.json", import.meta.url), stableJson(projection));
fs.writeFileSync(new URL("../projection-report.md", import.meta.url), markdownFor(projection));
console.log(`Projection artifacts generated: ${projection.apps.active.length} active, ${projection.apps.pending.length} pending, ${projection.apps.rejected.length} rejected.`);
