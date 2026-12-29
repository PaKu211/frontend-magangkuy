CREATE TABLE owners (
 id TEXT PRIMARY KEY NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 payload TEXT NOT NULL DEFAULT '{"saved":[],"entries":[],"reminders":[]}' CHECK(json_valid(payload)),
 created INTEGER NOT NULL
);
CREATE TABLE passkeys (
 credential TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
 host TEXT NOT NULL,
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL
);
CREATE INDEX passkey_owner ON passkeys(owner);
CREATE TABLE sessions (
 digest TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
 host TEXT NOT NULL,
 issued INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX session_owner ON sessions(owner);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE challenges (
 digest TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL,
 host TEXT NOT NULL,
 action TEXT NOT NULL,
 subject TEXT,
 expires INTEGER NOT NULL
);
CREATE INDEX challenge_expiry ON challenges(expires);
CREATE TABLE pairings (
 owner TEXT PRIMARY KEY NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
 digest TEXT NOT NULL UNIQUE,
 expires INTEGER NOT NULL
);
