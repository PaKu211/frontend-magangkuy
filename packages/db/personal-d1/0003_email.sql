CREATE TABLE verified_email (
 owner TEXT PRIMARY KEY NOT NULL REFERENCES passwords(owner) ON DELETE CASCADE,
 verified_at INTEGER NOT NULL
);
CREATE TABLE email_links (
 owner TEXT NOT NULL REFERENCES passwords(owner) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 digest TEXT UNIQUE NOT NULL,
 issued INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 PRIMARY KEY(owner,purpose)
);
CREATE INDEX email_expiry ON email_links(expires);
CREATE TRIGGER verified_cleanup AFTER INSERT ON verified_email BEGIN
 DELETE FROM email_links WHERE owner=NEW.owner AND purpose='verify';
END;
CREATE TRIGGER reset_cleanup AFTER UPDATE OF verifier ON passwords BEGIN
 DELETE FROM sessions WHERE owner=NEW.owner;
 DELETE FROM pairings WHERE owner=NEW.owner;
 DELETE FROM challenges WHERE subject=NEW.owner AND action='link';
 DELETE FROM email_links WHERE owner=NEW.owner;
END;
