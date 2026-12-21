BEGIN;
-- app.user_id and app.mfa are transaction-local values set by the trusted server.
CREATE FUNCTION mk.set_recruiter(campus uuid,position_id uuid,member uuid,expected integer,enable_access boolean,reason text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); listing mk.listings; target uuid; next_version integer;
BEGIN
 IF uid IS NULL OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
    OR enable_access IS NULL OR nullif(btrim(reason),'') IS NULL OR length(reason)>600
 THEN RAISE EXCEPTION 'unauthorized assignment' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM mk.memberships WHERE user_id=uid AND org_id=campus AND role='campus_admin' AND state='active' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'campus administrator required' USING ERRCODE='42501'; END IF;
 SELECT * INTO listing FROM mk.listings WHERE id=position_id AND campus_id=campus FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT FROM mk.memberships WHERE user_id=uid AND org_id=listing.company_id AND state='active')
 THEN RAISE EXCEPTION 'invalid position' USING ERRCODE='42501'; END IF;
 IF listing.version IS DISTINCT FROM expected THEN RAISE EXCEPTION 'stale position' USING ERRCODE='40001'; END IF;
 SELECT m.user_id INTO target FROM mk.memberships m JOIN mk.users u ON u.id=m.user_id
 WHERE m.id=member AND m.org_id=listing.company_id AND m.role='recruiter' AND m.user_id<>uid
 AND (NOT enable_access OR (m.state='active' AND u.state='active' AND u.deleted_at IS NULL))
 FOR SHARE OF m,u;
 IF NOT FOUND OR (enable_access AND (listing.state<>'published' OR listing.published_at>statement_timestamp()
 OR NOT mk.eligible(campus,listing.company_id)))
 THEN RAISE EXCEPTION 'invalid recruiter' USING ERRCODE='42501'; END IF;
 IF enable_access THEN
   INSERT INTO mk.assignments AS a(listing_id,membership_id) VALUES(position_id,member)
     ON CONFLICT(listing_id,membership_id) DO UPDATE SET revoked_at=NULL WHERE a.revoked_at IS NOT NULL;
 ELSE
   UPDATE mk.assignments SET revoked_at=clock_timestamp()
     WHERE listing_id=position_id AND membership_id=member AND revoked_at IS NULL;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'no change' USING ERRCODE='23514'; END IF;
 UPDATE mk.listings SET updated_at=now() WHERE id=position_id RETURNING version INTO next_version;
 INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id,reason_code)
 VALUES(uid,campus,'recruiter.assignment','assignment',
 (SELECT id FROM mk.assignments WHERE listing_id=position_id AND membership_id=member),
 CASE WHEN enable_access THEN 'granted' ELSE 'revoked' END,gen_random_uuid(),btrim(reason));
 RETURN next_version;
END $$;
REVOKE ALL ON FUNCTION mk.set_recruiter(uuid,uuid,uuid,integer,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.set_recruiter(uuid,uuid,uuid,integer,boolean,text) TO mk_runtime;
COMMIT;
