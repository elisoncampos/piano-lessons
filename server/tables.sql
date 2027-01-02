CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, target INTEGER NOT NULL,
  password TEXT NOT NULL, recovery TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, data TEXT, mutation TEXT
) STRICT;
-- Legacy sessions table kept for non-destructive applies on existing DBs.
-- Auth is now a stateless HS256 JWT; the application no longer reads or writes sessions.
CREATE TABLE IF NOT EXISTS sessions (
  hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS owner_idx ON sessions(owner);
CREATE INDEX IF NOT EXISTS expiry_idx ON sessions(expires);
CREATE TABLE IF NOT EXISTS attempts (
  bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL, hits INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(expires);
