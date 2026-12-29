CREATE TABLE clerk_users (
 issuer TEXT NOT NULL,
 subject TEXT NOT NULL,
 owner TEXT UNIQUE NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
 PRIMARY KEY (issuer,subject)
);
CREATE TABLE clerk_exchanges (
 digest TEXT PRIMARY KEY NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX clerk_exchange_expiry ON clerk_exchanges(expires);
