BEGIN;
-- Only the server provides the actor and consent text version. One transaction per request.
CREATE FUNCTION mk.internal_request(request_id uuid,resource_id uuid,expected integer,policy_version text,files uuid[],destination mk.stage)
RETURNS TABLE(id uuid,version integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); existing mk.request_keys; app mk.applications; fingerprint bytea;
 op text:=CASE WHEN destination IS NULL THEN 'internal:apply' ELSE 'internal:move' END;
BEGIN
 IF uid IS NULL OR request_id IS NULL OR expected IS NULL OR resource_id IS NULL THEN
  RAISE EXCEPTION 'missing session' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('internal:'||uid::text,0));
 fingerprint:=sha256(convert_to(jsonb_build_array(resource_id,expected,policy_version,files,destination)::text,'UTF8'));
 IF destination IS NOT NULL THEN
  SELECT * INTO app FROM mk.applications a WHERE a.id=resource_id AND a.kind='internal' FOR UPDATE;
  IF NOT FOUND OR (app.owner_id<>uid AND (app.status='withdrawn' OR NOT mk.recruits(app.listing_id))) THEN
   RAISE EXCEPTION 'missing application' USING ERRCODE='P0002'; END IF;
 END IF;
 SELECT * INTO existing FROM mk.request_keys k WHERE k.actor_id=uid AND k.operation=op AND k.key=request_id::text;
 IF FOUND THEN
  IF existing.body_digest<>fingerprint THEN RAISE EXCEPTION 'request conflict' USING ERRCODE='23505'; END IF;
  RETURN QUERY SELECT existing.result_id,existing.result_version;
  RETURN;
 END IF;
 IF destination IS NULL THEN
   id:=mk.submit_internal(resource_id,expected,policy_version,true,files);
   version:=1;
 ELSE
   id:=resource_id;
   version:=mk.advance(resource_id,expected,destination);
 END IF;
 INSERT INTO mk.request_keys(actor_id,operation,key,body_digest,result_id,result_version) VALUES(uid,op,request_id::text,fingerprint,id,version);
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION mk.internal_request(uuid,uuid,integer,text,uuid[],mk.stage) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.internal_request(uuid,uuid,integer,text,uuid[],mk.stage) TO mk_runtime;
COMMIT;
