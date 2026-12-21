-- Disposable databases only. Invalidates tickets and removes verification digests.
BEGIN;
DROP FUNCTION mk.lock_upload(uuid,integer),mk.file_metadata(uuid),mk.reserve_document(uuid,text,integer,text),
  mk.finish_document(uuid,text,text,text),mk.issue_download(uuid,uuid,timestamptz),
  mk.redeem_download(uuid),mk.retire_document(uuid);
DROP TABLE mk.download_grants;
DROP INDEX mk.version_owner;
ALTER TABLE mk.document_versions DROP COLUMN content_digest;
COMMIT;
