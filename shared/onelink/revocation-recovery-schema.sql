CREATE TABLE IF NOT EXISTS onelink_revocations (
 id TEXT PRIMARY KEY,
 sealed TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 due_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS onelink_revocations_due ON onelink_revocations(due_at,attempts);
