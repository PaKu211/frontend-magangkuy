-- Stable, non-transferable handles. No message content or sender is stored.
CREATE TABLE student_alias (
  owner TEXT PRIMARY KEY NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  local TEXT NOT NULL UNIQUE,
  gmail TEXT,
  confirmed INTEGER,
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  last_check INTEGER NOT NULL DEFAULT 0,
  last_forward INTEGER,
  CHECK(active=0 OR (confirmed IS NOT NULL AND gmail IS NOT NULL))
);
CREATE TABLE alias_challenge (
  owner TEXT PRIMARY KEY NOT NULL REFERENCES student_alias(owner) ON DELETE CASCADE,
  gmail TEXT NOT NULL,
  digest TEXT NOT NULL,
  issued INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER reserve_student_alias AFTER INSERT ON owners BEGIN
  INSERT INTO student_alias(owner,local) VALUES(NEW.id,'mk-'||lower(hex(randomblob(8))));
END;
INSERT INTO student_alias(owner,local) SELECT id,'mk-'||lower(hex(randomblob(8))) FROM owners;
