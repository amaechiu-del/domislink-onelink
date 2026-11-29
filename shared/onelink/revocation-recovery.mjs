export function revocationRecovery({db,vault,revoke,clock=Date.now}){
 const maxAttempts=5;
 return {
 async enqueue(credentials){
  const id=crypto.randomUUID(), sealed=await vault.seal('revocation:'+id,credentials);
  await db.prepare('INSERT INTO onelink_revocations(id,sealed,attempts,due_at) VALUES(?,?,0,?)').bind(id,sealed,clock()).run();
  return id;
 },
 async drain(){
  const now=clock();
  const {results}=await db.prepare('SELECT id,sealed,attempts FROM onelink_revocations WHERE attempts<? AND due_at<=? ORDER BY due_at LIMIT 10').bind(maxAttempts,now).all();
  for(const row of results){
   const claimed=await db.prepare('UPDATE onelink_revocations SET attempts=attempts+1,due_at=? WHERE id=? AND attempts=? AND due_at<=? RETURNING id').bind(now+60000*2**row.attempts,row.id,row.attempts,now).first();
   if(!claimed)continue;
   let ok=false;
   try{ok=await revoke(await vault.open(row.id.startsWith('session:')?row.id.slice(8):'revocation:'+row.id,row.sealed));}catch{}
   if(ok)await db.prepare('DELETE FROM onelink_revocations WHERE id=? AND attempts=?').bind(row.id,row.attempts+1).run();
  }
 }
 };
}
