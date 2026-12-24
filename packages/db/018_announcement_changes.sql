BEGIN;
CREATE FUNCTION mk.editable_announcements() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'body',a.body,'version',a.version,'campusId',a.campus_id)
   ORDER BY a.published_at DESC,a.id),'[]'::jsonb)
 FROM mk.announcements a JOIN mk.organizations o ON o.id=a.campus_id AND o.state='active'
 WHERE a.withdrawn_at IS NULL AND current_setting('app.role',true)='campus_admin'
 AND current_setting('app.mfa',true)='true' AND EXISTS(SELECT FROM mk.memberships m
 WHERE m.org_id=a.campus_id AND m.user_id=mk.actor() AND m.role='campus_admin' AND m.state='active')
$$;
CREATE FUNCTION mk.change_announcement(campus uuid, request uuid, input jsonb)
RETURNS TABLE(id uuid,version integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); previous mk.publication_requests; target uuid:=(input->>'id')::uuid;
 expected integer:=(input->>'version')::integer; withdraw boolean:=input->>'kind'='withdraw';
BEGIN
 IF uid IS NULL OR current_setting('app.role',true) IS DISTINCT FROM 'campus_admin'
 OR current_setting('app.mfa',true) IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM FROM mk.memberships m JOIN mk.organizations o ON o.id=m.org_id
 WHERE m.org_id=campus AND o.kind='university' AND o.state='active' AND m.user_id=uid
 AND m.role='campus_admin' AND m.state='active' FOR SHARE OF m,o;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF target IS NULL OR expected IS NULL OR expected<1 OR request IS NULL OR withdraw IS NULL
 OR input->>'kind' NOT IN ('correct','withdraw') OR coalesce(length(btrim(input->>'reason')),0) NOT BETWEEN 1 AND 600
 OR (NOT withdraw AND (coalesce(length(btrim(input->>'title')),0) NOT BETWEEN 1 AND 140
 OR coalesce(length(btrim(input->>'body')),0) NOT BETWEEN 1 AND 4000)) THEN
   RAISE EXCEPTION 'invalid' USING ERRCODE='23514'; END IF;
 INSERT INTO mk.publication_requests(actor_id,request_key,campus_id,payload) VALUES(uid,request,campus,input) ON CONFLICT DO NOTHING;
 SELECT * INTO previous FROM mk.publication_requests r WHERE r.actor_id=uid AND r.request_key=request FOR UPDATE;
 IF previous.campus_id<>campus OR previous.payload<>input THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
 IF previous.target_id IS NULL THEN
   UPDATE mk.announcements a SET title=CASE WHEN withdraw THEN a.title ELSE btrim(input->>'title') END,
    body=CASE WHEN withdraw THEN a.body ELSE btrim(input->>'body') END,
    withdrawn_at=CASE WHEN withdraw THEN now() END,version=a.version+1
    WHERE a.id=target AND a.campus_id=campus AND a.version=expected AND a.withdrawn_at IS NULL;
   IF NOT FOUND THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='23505'; END IF;
   UPDATE mk.publication_requests SET target_id=target WHERE actor_id=uid AND request_key=request;
   INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id)
   VALUES(uid,campus,'announcement.'||(input->>'kind'),'announcement',target,'success',gen_random_uuid());
 END IF;
 RETURN QUERY SELECT target,expected+1;
END $$;
REVOKE ALL ON FUNCTION mk.editable_announcements(),mk.change_announcement(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.editable_announcements(),mk.change_announcement(uuid,uuid,jsonb) TO mk_runtime;
COMMIT;
