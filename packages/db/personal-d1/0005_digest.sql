CREATE TABLE digest_delivery (
 owner TEXT PRIMARY KEY NOT NULL REFERENCES verified_email(owner) ON DELETE CASCADE,
 issued INTEGER NOT NULL
);
