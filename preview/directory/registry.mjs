// Build-time only. Read an authorized /v1/services export from stdin.
// node registry.mjs approved.json < services.json > candidate.html
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const template=readFileSync(new URL('./OneLink-Directory.html',import.meta.url),'utf8');
const pattern=/\/\/ catalog:start\nconst entries=(\[[\s\S]*?\]);\n\/\/ catalog:end/;
const data=JSON.parse(template.match(pattern)[1]);
export function build(snapshot, approvals){
 if(!Array.isArray(snapshot?.services)||snapshot.services.length>=250)
  throw Error('Missing or potentially truncated Registry inventory');
 if(!Array.isArray(approvals)||!approvals.length)throw Error('No publication approvals');
 const allowed=new Map();
 for(const a of approvals){
  const entry=data.find(row=>row[0]===a?.app);
  if(!entry||['Review','Roadmap'].includes(entry[4])||a.public!==true||
     !/^[a-z][a-z0-9-]{1,63}$/.test(a.service??'')||typeof a.service!=='string'||
     allowed.has(a.app)||[...allowed.values()].includes(a.service))
   throw Error('Invalid or duplicate approval');
  allowed.set(a.app,a.service);
 }
 let count=0;
 const rows=data.map(([id,name,category,description,source='Apps'])=>{
  const matches=snapshot.services.filter(r=>allowed.has(id)&&r?.id===allowed.get(id));
  const r=matches[0];
  const origin='https://'+id+'.domislink.com';
  const ok=matches.length===1&&r.lifecycle==='ready'&&r.environment==='production'&&
    [origin,origin+'/'].includes(r.base_url);
  if(ok)count++;
  return [id,name,category,description,source,!ok&&source!=='Roadmap'];
 });
 if(count!==allowed.size)throw Error('Approved destination missing, ambiguous or ineligible');
 // Reuse curated strings only. Never serialize any Registry field into public HTML.
 return template.replace(pattern,()=> 'const entries='+JSON.stringify(rows).replaceAll('<','\\u003c')+';')
  .replace('Directory preview ·','Registry review build ·')
  .replace(/<footer>.*?<\/footer>/,'<footer>DomisLink · Registry review</footer>');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const approvals=JSON.parse(readFileSync(process.argv[2],'utf8'));
 process.stdout.write(build(JSON.parse(readFileSync(0,'utf8')),approvals));
}
