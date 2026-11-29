-- Application-side staging schema; never apply to production implicitly.
CREATE TABLE IF NOT EXISTS onelink_transactions (
 session_id TEXT NOT NULL,
 state TEXT NOT NULL,
 payload TEXT NOT NULL,
 PRIMARY KEY(session_id,state)
);
