-- Export announcements and publication receipts before rollback; listings and partners remain.
BEGIN;
DROP FUNCTION mk.publish_campus(uuid,uuid,jsonb);
DROP FUNCTION mk.publishing_context();
DROP VIEW mk.public_announcements;
DROP TABLE mk.publication_requests;
DROP TABLE mk.announcements;
COMMIT;
