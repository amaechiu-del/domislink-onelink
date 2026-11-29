import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareInfrastructure} from './infrastructure-plan.mjs';
const manifest=JSON.parse(readFileSync(new URL('./staging-infrastructure-manifest.json',import.meta.url),'utf8'));
export function verifyBlob(bytes,expected){
 const b=Buffer.from(bytes);
 return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')===expected;
}
export function templates(inventory,now){
 const plan=prepareInfrastructure(inventory,now);
 return {...plan,templates:manifest.targets.map((t,i)=>{
 const r=plan.resources[i];
 if(t.name!==r.worker||t.database!==r.database||t.binding!==r.binding)throw Error('Target mismatch');
 return {mode:'plan-only',deployable:false,source:{repository:t.repository,commit:t.commit,files:t.files},wranglerPreview:{name:t.name,main:t.main,compatibility_date:'2025-01-09',workers_dev:false,preview_urls:false,d1_databases:[{binding:t.binding,database_name:t.database,database_id:null}],vars:{DEPLOYMENT_ENV:'staging'}}};
 })};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1].replaceAll('\\','/')).href){
 throw Error('Use the plan-only PowerShell wrapper');
}
