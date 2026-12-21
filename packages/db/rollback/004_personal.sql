-- Only after retiring the personal adapter. Preserve accounts, applications and receipts.
BEGIN;
DROP TRIGGER note_changed ON mk.notes;
DROP FUNCTION mk.note_changed();
DROP TRIGGER external_submission_time ON mk.applications;
DROP TRIGGER external_time ON mk.status_events;
DROP FUNCTION mk.external_time(),mk.external_submission_time(),
  mk.personal_replay(text,uuid,bytea),mk.personal_complete(text,uuid,uuid,integer);
DROP INDEX mk.personal_page,mk.notes_page,mk.history_owner;
ALTER TABLE mk.applications DROP COLUMN source_zone,DROP COLUMN deadline_precision;
ALTER TABLE mk.request_keys DROP COLUMN result_version;
COMMIT;
