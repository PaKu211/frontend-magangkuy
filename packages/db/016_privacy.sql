BEGIN;
-- Existing receipts have neither a client key nor a downloadable format.
ALTER TABLE mk.privacy_requests ADD COLUMN request_key uuid,
  ADD COLUMN export_format text CHECK (export_format IS NULL OR (export_format IN ('csv','json') AND kind='export')),
  ADD CONSTRAINT privacy_retry UNIQUE(owner_id,request_key);
GRANT SELECT(export_format) ON mk.privacy_requests TO mk_runtime;

CREATE FUNCTION mk.request_privacy(operation text, file_format text, token uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); saved mk.privacy_requests;
BEGIN
  IF uid IS NULL OR current_setting('app.reverified',true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'verification required' USING ERRCODE='42501';
  END IF;
  IF token IS NULL OR operation IS NULL OR operation NOT IN ('erase','export') OR
    (operation='erase' AND file_format IS NOT NULL) OR
    (operation='export' AND (file_format IS NULL OR file_format NOT IN ('json','csv'))) THEN
    RAISE EXCEPTION 'invalid privacy request' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('privacy:'||uid::text,0));
  SELECT * INTO saved FROM mk.privacy_requests WHERE owner_id=uid AND request_key=token;
  IF FOUND THEN
    IF saved.kind<>operation OR saved.export_format IS DISTINCT FROM file_format THEN
      RAISE EXCEPTION 'key conflict' USING ERRCODE='23505';
    END IF;
    RETURN saved.id;
  END IF;
  IF operation='erase' THEN
    SELECT * INTO saved FROM mk.privacy_requests WHERE owner_id=uid AND kind='erase'
      AND state IN ('pending','processing');
    IF FOUND THEN RETURN saved.id; END IF;
  END IF;
  INSERT INTO mk.privacy_requests(owner_id,kind,request_key,export_format,state,completed_at)
    VALUES(uid,operation,token,file_format,CASE WHEN operation='export' THEN 'completed' ELSE 'pending' END,
      CASE WHEN operation='export' THEN now() END) RETURNING * INTO saved;
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
    VALUES(uid,'privacy.'||operation,'privacy_request',saved.id,saved.state,gen_random_uuid());
  RETURN saved.id;
END $$;
REVOKE ALL ON FUNCTION mk.request_privacy(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.request_privacy(text,text,uuid) TO mk_runtime;
COMMIT;
