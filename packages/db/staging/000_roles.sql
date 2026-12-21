BEGIN;
-- For a NEW staging project only. Login credentials are provisioned outside the repo.
CREATE ROLE mk_runtime NOLOGIN NOINHERIT;
CREATE ROLE mk_document_maintenance NOLOGIN NOINHERIT;
COMMIT;
