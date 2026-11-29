// Local-only adapter. Bootstrap row requires explicit independent initialization.
const valid=p=>p&&Number.isSafeInteger(p.version)&&p.version>=0&&(p.version===0?p.digest==='':typeof p.digest==='string'&&/^[a-f0-9]{64}$/.test(p.digest));
export function localTrustCheckpoint(db,environment){
 if(environment!=='local-trust-test'||!db)throw Error('Local trust checkpoint only');
 return {async read(){const row=await db.prepare('SELECT version,digest FROM trust_checkpoint WHERE id=1').first();if(!valid(row))throw Error('Missing or invalid checkpoint');return row;},
 async compareAndSet(old,next){if(!valid(old)||!valid(next)||next.version<=old.version)throw Error('Invalid checkpoint transition');const r=await db.prepare('UPDATE trust_checkpoint SET version=?,digest=? WHERE id=1 AND version=? AND digest=?').bind(next.version,next.digest,old.version,old.digest).run();return r.meta.changes===1;}};
}
