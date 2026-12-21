BEGIN;
-- Provision mk_document_maintenance separately. HTTP credentials must not inherit it.
GRANT USAGE ON SCHEMA mk TO mk_document_maintenance;
CREATE TABLE mk.document_limits (
  scope text NOT NULL CHECK (scope IN ('account','source')),
  fingerprint text NOT NULL,
  resets_at timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits>0),
  PRIMARY KEY(scope,fingerprint)
);
ALTER TABLE mk.document_limits ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_limit_expiry ON mk.document_limits(resets_at);

CREATE FUNCTION mk.document_budget(source_hash text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); bucket text; deadline timestamptz; cap integer; stamp timestamptz;
BEGIN
  IF uid IS NULL OR source_hash IS NULL OR source_hash !~ '^[a-f0-9]{64}$'
    THEN RAISE EXCEPTION 'missing principal' USING ERRCODE='42501'; END IF;
  -- Charge account first so one exhausted account cannot exhaust a shared campus IP.
  FOREACH bucket IN ARRAY ARRAY['account','source'] LOOP
    cap:=CASE WHEN bucket='account' THEN 60 ELSE 600 END;
    stamp:=clock_timestamp();
    INSERT INTO mk.document_limits AS l(scope,fingerprint,resets_at,hits)
      VALUES(bucket,CASE WHEN bucket='account' THEN uid::text ELSE source_hash END,
        stamp+interval '60 seconds',1)
    ON CONFLICT (scope,fingerprint) DO UPDATE SET
      hits=CASE WHEN l.resets_at<=stamp THEN 1 ELSE l.hits+1 END,
      resets_at=CASE WHEN l.resets_at<=stamp THEN excluded.resets_at ELSE l.resets_at END
    WHERE l.resets_at<=stamp OR l.hits<cap;
    IF NOT FOUND THEN
      SELECT resets_at INTO deadline FROM mk.document_limits
        WHERE scope=bucket AND fingerprint=CASE WHEN bucket='account' THEN uid::text ELSE source_hash END;
      RETURN greatest(1,ceil(extract(epoch FROM deadline-clock_timestamp()))::integer);
    END IF;
  END LOOP;
  RETURN 0;
END $$;
REVOKE ALL ON FUNCTION mk.document_budget(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.document_budget(text) TO mk_runtime;

-- A separate queue avoids changing the business version on each storage retry.
CREATE TABLE mk.document_cleanup (
  version_id uuid PRIMARY KEY REFERENCES mk.document_versions(id),
  retry_at timestamptz NOT NULL,
  done_at timestamptz
);
ALTER TABLE mk.document_cleanup ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_cleanup_candidates ON mk.document_versions(created_at,id)
  WHERE scan_state IN ('purged','quarantine');
CREATE INDEX attachment_version ON mk.attachments(document_version_id);
CREATE FUNCTION mk.claim_document_cleanup() RETURNS TABLE(target uuid, key_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v mk.document_versions;
BEGIN
  DELETE FROM mk.document_limits WHERE (scope,fingerprint) IN
    (SELECT scope,fingerprint FROM mk.document_limits WHERE resets_at<=now()
      ORDER BY resets_at LIMIT 500 FOR UPDATE SKIP LOCKED);
  DELETE FROM mk.download_grants WHERE token_digest IN
    (SELECT token_digest FROM mk.download_grants WHERE expires_at<=now()
      ORDER BY expires_at LIMIT 500 FOR UPDATE SKIP LOCKED);
  FOR v IN SELECT d.* FROM mk.document_versions d
    WHERE (d.scan_state='purged' OR (d.scan_state='quarantine' AND d.created_at<=now()-interval '23 hours'))
      AND d.object_key ~ '^private/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      AND NOT EXISTS (SELECT FROM mk.attachments WHERE document_version_id=d.id)
      AND NOT EXISTS (SELECT FROM mk.document_cleanup q WHERE q.version_id=d.id
        AND (q.done_at IS NOT NULL OR q.retry_at>now()))
    ORDER BY d.created_at,d.id LIMIT 25 FOR UPDATE OF d SKIP LOCKED
  LOOP
    INSERT INTO mk.document_cleanup AS q(version_id,retry_at)
      VALUES(v.id,now()+interval '10 minutes')
      ON CONFLICT(version_id) DO UPDATE SET retry_at=excluded.retry_at
      WHERE q.done_at IS NULL AND q.retry_at<=now();
    IF NOT FOUND THEN CONTINUE; END IF;
    IF v.scan_state='quarantine' THEN
      UPDATE mk.document_versions SET scan_state='purged',purged_at=now() WHERE id=v.id;
      INSERT INTO mk.audit_events(action,target_type,target_id,result,trace_id)
        VALUES('document.expire','document_version',v.id,'purged',gen_random_uuid());
    END IF;
    DELETE FROM mk.download_grants WHERE version_id=v.id;
    target:=v.id; key_name:=v.object_key;
    RETURN NEXT;
  END LOOP;
END $$;

CREATE FUNCTION mk.complete_document_cleanup(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE mk.document_cleanup SET done_at=now() WHERE version_id=target AND done_at IS NULL;
  IF FOUND THEN
    INSERT INTO mk.audit_events(action,target_type,target_id,result,trace_id)
      VALUES('document.cleanup','document_version',target,'removed',gen_random_uuid());
  END IF;
END $$;
REVOKE ALL ON FUNCTION mk.claim_document_cleanup(),mk.complete_document_cleanup(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.claim_document_cleanup(),mk.complete_document_cleanup(uuid)
  TO mk_document_maintenance;
COMMIT;
