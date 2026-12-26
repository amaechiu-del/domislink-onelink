export async function runBatch(tasks,handlers,{concurrency=2}={}){
 if(!Array.isArray(tasks)||tasks.length>100||!Number.isInteger(concurrency)||concurrency<1||concurrency>4)throw new Error('Invalid batch');
 const pending=new Map(),results=new Map();
 for(const t of tasks){
  if(typeof t.id!=='string'||!t.id||pending.has(t.id)||!Array.isArray(t.dependsOn)||!Object.hasOwn(handlers,t.kind)||t.readOnly!==true)throw new Error('Invalid task');
  pending.set(t.id,t);
 }
 for(const t of tasks)if(t.dependsOn.some(d=>!pending.has(d)))throw new Error('Unknown dependency');
 while(pending.size){
  for(const [id,t] of pending)if(t.dependsOn.some(d=>results.has(d)&&results.get(d).status!=='completed')){results.set(id,{id,status:'blocked'});pending.delete(id);}
  if(!pending.size)break;
  const ready=[...pending.values()].filter(t=>t.dependsOn.every(d=>results.get(d)?.status==='completed')).slice(0,concurrency);
  if(!ready.length){for(const id of pending.keys())results.set(id,{id,status:'blocked',reason:'unresolved dependencies'});break;}
  await Promise.all(ready.map(async t=>{try{const output=await handlers[t.kind](t.input);results.set(t.id,{id:t.id,status:'completed',output});}catch{results.set(t.id,{id:t.id,status:'failed'});}finally{pending.delete(t.id);}}));
 }
 return tasks.map(t=>results.get(t.id));
}
