BEGIN;
DROP TRIGGER cancel_archived_reminders ON mk.applications;
DROP FUNCTION mk.cancel_archived_reminders();
DROP FUNCTION mk.deliver_reminders();
COMMIT;
