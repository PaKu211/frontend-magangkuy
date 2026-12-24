BEGIN;
DROP FUNCTION mk.change_announcement(uuid,uuid,jsonb),mk.editable_announcements();
COMMIT;
