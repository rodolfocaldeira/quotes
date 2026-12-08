CREATE TABLE IF NOT EXISTS loves (
  id TEXT PRIMARY KEY,
  n  INTEGER NOT NULL DEFAULT 0
);

-- One row per visitor per quote: a salted hash, never the IP itself.
CREATE TABLE IF NOT EXISTS votes (
  h TEXT PRIMARY KEY
);
