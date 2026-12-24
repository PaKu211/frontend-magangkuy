BEGIN;
DROP FUNCTION mk.request_privacy(text,text,uuid);
ALTER TABLE mk.privacy_requests DROP COLUMN request_key, DROP COLUMN export_format;
COMMIT;
