-- Test clusters only. Deleted PDFs cannot be recovered by rolling back the schema.
BEGIN;
DROP FUNCTION mk.document_budget(text),mk.claim_document_cleanup(),mk.complete_document_cleanup(uuid);
DROP TABLE mk.document_limits,mk.document_cleanup;
DROP INDEX mk.document_cleanup_candidates,mk.attachment_version;
REVOKE USAGE ON SCHEMA mk FROM mk_document_maintenance;
COMMIT;
