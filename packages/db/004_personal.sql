BEGIN;
-- Store only the digest and the original receipt, never a copy of private input.
ALTER TABLE mk.request_keys ADD COLUMN result_version integer CHECK (result_version>0);
ALTER TABLE mk.applications ADD COLUMN source_zone text,
  ADD COLUMN deadline_precision text CHECK (deadline_precision IN ('date','instant'));
CREATE INDEX personal_page ON mk.applications(owner_id,id);
CREATE INDEX notes_page ON mk.notes(application_id,id);
CREATE INDEX history_owner ON mk.status_events(application_id,occurred_at);

-- One transaction per personal POST. Serialize duplicate checks as well as key reuse.
CREATE FUNCTION mk.personal_replay(op text, token uuid, digest bytea)
RETURNS TABLE(resource uuid, revision integer) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog AS $$
DECLARE uid uuid := mk.actor(); saved mk.request_keys;
BEGIN
  IF uid IS NULL OR op NOT IN ('external','note','stage') OR token IS NULL
    OR octet_length(digest) IS DISTINCT FROM 32 THEN
    RAISE EXCEPTION 'invalid request' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('personal:'||uid::text,0));
  SELECT * INTO saved FROM mk.request_keys k WHERE k.actor_id=uid
    AND k.operation='personal:'||op AND k.key=token::text FOR UPDATE;
  IF FOUND THEN
    IF saved.body_digest<>digest OR saved.result_id IS NULL THEN
      RAISE EXCEPTION 'key conflict' USING ERRCODE='23505';
    END IF;
    IF (op='note' AND NOT EXISTS (SELECT FROM mk.notes WHERE id=saved.result_id AND owner_id=uid))
      OR (op<>'note' AND NOT EXISTS (SELECT FROM mk.applications WHERE id=saved.result_id
        AND owner_id=uid AND kind='external')) THEN
      RAISE EXCEPTION 'missing receipt' USING ERRCODE='P0002';
    END IF;
    RETURN QUERY SELECT saved.result_id,saved.result_version;
  ELSE
    INSERT INTO mk.request_keys(actor_id,operation,key,body_digest)
      VALUES(uid,'personal:'||op,token::text,digest);
  END IF;
END $$;
CREATE FUNCTION mk.personal_complete(op text, token uuid, resource uuid, revision integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE mk.request_keys SET result_id=resource,result_version=revision
    WHERE actor_id=mk.actor() AND op IN ('external','note','stage')
      AND operation='personal:'||op AND key=token::text AND result_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'missing key' USING ERRCODE='P0002'; END IF;
END $$;
REVOKE ALL ON FUNCTION mk.personal_replay(text,uuid,bytea),
  mk.personal_complete(text,uuid,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.personal_replay(text,uuid,bytea),
  mk.personal_complete(text,uuid,uuid,integer) TO mk_runtime;
GRANT INSERT (source_zone,deadline_precision) ON mk.applications TO mk_runtime;

-- Preserve a self-reported time without rewriting existing events or internal decisions.
CREATE FUNCTION mk.external_time() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog AS $$
DECLARE reported timestamptz;
BEGIN
  IF NEW.origin='self' AND EXISTS (SELECT FROM mk.applications a
      WHERE a.id=NEW.application_id AND a.kind='external') THEN
    reported := nullif(current_setting('app.external_at',true),'')::timestamptz;
    IF reported IS NOT NULL THEN
      IF reported>clock_timestamp() OR EXISTS (SELECT FROM mk.status_events e
        WHERE e.application_id=NEW.application_id AND e.seq>1 AND e.occurred_at>reported)
        OR EXISTS (SELECT FROM mk.status_events e WHERE e.application_id=NEW.application_id
          AND e.to_status='submitted' AND e.occurred_at>reported)
      THEN RAISE EXCEPTION 'invalid event time' USING ERRCODE='22007'; END IF;
      NEW.occurred_at := reported;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER external_time BEFORE INSERT ON mk.status_events
  FOR EACH ROW EXECUTE FUNCTION mk.external_time();
CREATE FUNCTION mk.external_submission_time() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.kind='external' AND OLD.status='preparing' AND NEW.status='submitted' THEN
    NEW.submitted_at := coalesce(nullif(current_setting('app.external_at',true),'')::timestamptz,NEW.submitted_at);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER external_submission_time BEFORE UPDATE OF status ON mk.applications
  FOR EACH ROW EXECUTE FUNCTION mk.external_submission_time();
REVOKE ALL ON FUNCTION mk.external_time(),mk.external_submission_time() FROM PUBLIC;
-- Notes are embedded in the private detail DTO. Invalidate its ETag on change.
CREATE FUNCTION mk.note_changed() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog AS $$
BEGIN
  UPDATE mk.applications SET archived_at=archived_at
    WHERE id=coalesce(NEW.application_id,OLD.application_id) AND owner_id=mk.actor();
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION mk.note_changed() FROM PUBLIC;
CREATE TRIGGER note_changed AFTER INSERT OR UPDATE OF body OR DELETE ON mk.notes
  FOR EACH ROW EXECUTE FUNCTION mk.note_changed();
COMMIT;
