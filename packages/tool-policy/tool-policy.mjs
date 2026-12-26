// Dependency-free capability selection. No provider calls or credentials.
export const tools = Object.freeze([
 ["git","repository.inspect","local"],["gh","repository.inspect","entitlement"],
 ["node","code.test","local"],["python","code.test","local"],
 ["ollama","code.reason","local"],["llama.cpp","code.reason","local"],
 ["playwright","browser.test","local"],["ffmpeg","media.convert","local"],
 ["pandoc","document.convert","local"],["imagemagick","image.edit","local"],
 ["tesseract","document.ocr","local"],["wrangler","cloud.deploy","entitlement"],
 ["continue","code.reason","specialist"],["codex","code.reason","specialist"],
 ["cline","code.reason","specialist"],["openhands","code.reason","specialist"],
 ["opencode","code.reason","specialist"]
].map(([id,capability,tier])=>Object.freeze({id,capability,tier})));
export function selectTool({capability, available=[], permitted=[], zeroCostVerified=[]}={}){
 if(typeof capability!=="string" || !Array.isArray(available)||!Array.isArray(permitted)||!Array.isArray(zeroCostVerified)) throw new TypeError("Invalid selection request");
 const candidates=tools.filter(t=>t.capability===capability&&available.includes(t.id)&&permitted.includes(t.id));
 // Availability and permissions must be supplied by a trusted server, never a browser.
 const local=candidates.find(t=>t.tier==="local"&&zeroCostVerified.includes(t.id));
 if(local)return {status:"selected",tool:local.id,automaticSpend:0};
 const entitled=candidates.find(t=>t.tier==="entitlement"&&zeroCostVerified.includes(t.id));
 if(entitled)return {status:"selected",tool:entitled.id,automaticSpend:0};
 return {status:"blocked",automaticSpend:0,approvalCandidates:candidates.filter(t=>t.tier==="specialist").map(t=>t.id)};
}
