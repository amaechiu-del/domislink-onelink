-- Application-side staging schema; never apply to production implicitly.
CREATE TABLE IF NOT EXISTS onelink_transactions (
 session_id TEXT NOT NULL,
 state TEXT NOT NULL,
 payload TEXT NOT NULL,
 expires_at INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(session_id,state)
);

CREATE TABLE IF NOT EXISTS onelink_sessions (token_hash TEXT PRIMARY KEY, subject TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS onelink_transactions_expiry ON onelink_transactions(expires_at);
CREATE INDEX IF NOT EXISTS onelink_sessions_expiry ON onelink_sessions(expires_at);
