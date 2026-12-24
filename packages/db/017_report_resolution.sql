BEGIN;
CREATE FUNCTION mk.resolve_report(target uuid, expected integer, reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); item mk.reports; campus uuid; company uuid;
BEGIN
  IF uid IS NULL OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
    OR current_setting('app.role',true) IS DISTINCT FROM 'campus_admin' THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
  END IF;
  SELECT * INTO item FROM mk.reports WHERE id=target FOR UPDATE;
  SELECT campus_id,company_id INTO campus,company FROM mk.listings WHERE id=item.listing_id FOR SHARE;
  PERFORM FROM mk.memberships m JOIN mk.organizations o ON o.id=m.org_id
    WHERE m.user_id=uid AND m.org_id=campus AND m.role IN ('moderator','campus_admin')
      AND o.state='active' AND m.state='active' FOR SHARE OF m,o;
  IF NOT FOUND OR item.reporter_id=uid OR EXISTS(SELECT FROM mk.memberships
    WHERE org_id=company AND user_id=uid AND state='active') THEN
    RAISE EXCEPTION 'missing' USING ERRCODE='P0002';
  END IF;
  IF item.version IS DISTINCT FROM expected THEN RAISE EXCEPTION 'stale' USING ERRCODE='40001'; END IF;
  IF item.state NOT IN ('open','investigating') OR reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 600 THEN
    RAISE EXCEPTION 'conflict' USING ERRCODE='23514';
  END IF;
  UPDATE mk.reports SET state='resolved',reviewer_id=uid,resolution=btrim(reason),resolved_at=now() WHERE id=target;
  INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id)
    VALUES(uid,campus,'report.resolve','report',target,'resolved',gen_random_uuid());
  RETURN target;
END $$;
REVOKE ALL ON FUNCTION mk.resolve_report(uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.resolve_report(uuid,integer,text) TO mk_runtime;
CREATE FUNCTION mk.campus_participants(campus uuid, start_day date, end_day date) RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); participants integer;
BEGIN
 IF uid IS NULL OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
   OR current_setting('app.role',true) IS DISTINCT FROM 'campus_admin'
   OR NOT EXISTS (SELECT FROM mk.memberships m JOIN mk.organizations o ON o.id=m.org_id
     WHERE m.org_id=campus AND m.user_id=uid AND m.role='campus_admin'
       AND m.state='active' AND o.state='active') THEN
   RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF start_day IS NULL OR end_day IS NULL OR end_day<start_day THEN
   RAISE EXCEPTION 'invalid period' USING ERRCODE='22023';
 END IF;
 SELECT count(DISTINCT a.owner_id) INTO participants FROM mk.applications a
   JOIN mk.listings l ON l.id=a.listing_id WHERE l.campus_id=campus AND a.kind='internal'
   AND a.submitted_at >= (start_day::timestamp AT TIME ZONE 'UTC')
   AND a.submitted_at < ((end_day+1)::timestamp AT TIME ZONE 'UTC')
   AND NOT EXISTS(SELECT FROM mk.memberships m WHERE m.user_id=uid AND m.org_id=l.company_id AND m.state='active');
 RETURN CASE WHEN participants>=5 THEN participants END;
END $$;
REVOKE ALL ON FUNCTION mk.campus_participants(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.campus_participants(uuid,date,date) TO mk_runtime;
COMMIT;
