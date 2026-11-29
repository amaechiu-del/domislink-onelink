// Apply the companion schema only to an approved application staging D1.
export async function consumeTransaction(db,{sessionId,state}) {
 return await db.prepare('DELETE FROM onelink_transactions WHERE session_id=? AND state=? RETURNING payload').bind(sessionId,state).first().then(row=>row?JSON.parse(row.payload):null);
}
export function sessionCookie(token,maxAge=3600) {
 if (!/^[A-Za-z0-9_-]{43,128}$/.test(token)||!Number.isInteger(maxAge)||maxAge<1||maxAge>86400) throw new Error('Invalid session');
 return '__Host-onelink='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge;
}
export async function registerStagingClient(db,{clientId,redirectUri,approvedRedirect,scopes,approvedOrigin}) {
 const u=new URL(redirectUri);
 if (!/^dl_[A-Za-z0-9_-]+$/.test(clientId)||u.protocol!=='https:'||u.origin!==approvedOrigin||!/^domislink-onelink-staging\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname)||u.username||u.password||u.search||u.hash||redirectUri!==approvedRedirect||JSON.stringify(scopes)!==JSON.stringify(['openid','profile','email'])) throw new Error('Invalid staging registration');
 const redirects=JSON.stringify([redirectUri]), scope=scopes.join(' ');
 await db.prepare('INSERT INTO sso_clients(client_id,client_name,redirect_uris,allowed_scopes,enabled,created_at) VALUES(?,?,?,?,1,CURRENT_TIMESTAMP) ON CONFLICT(client_id) DO NOTHING').bind(clientId,'DomisLink Registry staging',redirects,scope).run();
 const row=await db.prepare('SELECT redirect_uris,allowed_scopes,enabled FROM sso_clients WHERE client_id=?').bind(clientId).first();
 if (!row||row.redirect_uris!==redirects||row.allowed_scopes!==scope||row.enabled!==1) throw new Error('Conflicting client registration');
 return {clientId,redirectUri,scopes};
}
