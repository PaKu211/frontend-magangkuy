BEGIN;
CREATE FUNCTION mk.cancel_archived_reminders() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE mk.reminders SET state='cancelled' WHERE application_id=NEW.id
    AND owner_id=NEW.owner_id AND state='scheduled';
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION mk.cancel_archived_reminders() FROM PUBLIC;
CREATE TRIGGER cancel_archived_reminders AFTER UPDATE OF archived_at ON mk.applications
  FOR EACH ROW WHEN (OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL)
  EXECUTE FUNCTION mk.cancel_archived_reminders();
-- Only the scheduled worker may drain other owners' queues. No caller supplies an owner ID.
CREATE FUNCTION mk.deliver_reminders() RETURNS integer LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); processed integer;
BEGIN
  IF uid IS NULL AND NOT pg_has_role(session_user,'mk_document_maintenance','member') THEN
    RAISE EXCEPTION 'inactive' USING ERRCODE='42501';
  END IF;
  WITH due AS (
    SELECT r.id, EXISTS(SELECT FROM mk.users u WHERE u.id=r.owner_id AND u.state='active' AND u.deleted_at IS NULL) AND (
      EXISTS(SELECT FROM mk.applications a WHERE a.id=r.application_id AND a.owner_id=r.owner_id
        AND a.archived_at IS NULL AND a.status NOT IN ('accepted','declined','rejected','withdrawn')
        AND (r.kind<>'apply' OR (a.status='preparing' AND (a.closes_at IS NULL OR a.closes_at>statement_timestamp()))))
      OR EXISTS(SELECT FROM mk.published_catalog c WHERE c.id=r.listing_id AND NOT c.expired
        AND NOT EXISTS(SELECT FROM mk.applications a WHERE a.owner_id=r.owner_id AND a.listing_id=c.id))
    ) AS eligible
    FROM mk.reminders r WHERE r.state='scheduled' AND r.channel='in_app'
      AND r.due_at<=statement_timestamp() AND (uid IS NULL OR r.owner_id=uid)
    ORDER BY r.due_at,r.id LIMIT 100 FOR UPDATE OF r SKIP LOCKED
  ), changed AS (
    UPDATE mk.reminders r SET state=CASE WHEN due.eligible THEN 'fired' ELSE 'cancelled' END
    FROM due WHERE r.id=due.id RETURNING r.*
  ) INSERT INTO mk.notifications(user_id,event_key,type,resource_id)
    SELECT owner_id,'reminder:'||id,kind,coalesce(application_id,listing_id) FROM changed WHERE state='fired'
    ON CONFLICT(user_id,event_key) DO NOTHING;
  GET DIAGNOSTICS processed=ROW_COUNT;
  RETURN processed;
END $$;
REVOKE ALL ON FUNCTION mk.deliver_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.deliver_reminders() TO mk_runtime,mk_document_maintenance;
COMMIT;
