CREATE TABLE IF NOT EXISTS onelink_registry_tokens (session_hash TEXT PRIMARY KEY REFERENCES onelink_sessions(token_hash) ON DELETE CASCADE, sealed TEXT NOT NULL);
