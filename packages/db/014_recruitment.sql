BEGIN;
-- Only verified partnerships. Listing authorship never grants candidate access.
CREATE FUNCTION mk.recruitment_board() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor();
BEGIN
 IF uid IS NULL THEN RAISE insufficient_privilege; END IF;
 RETURN (WITH links AS (
  SELECT p.campus_id,p.company_id,c.name campus,o.name company,
   bool_or(m.role='student' AND m.org_id=p.campus_id) student,
   bool_or(m.role='recruiter' AND m.org_id=p.company_id) recruiter,
   bool_or(m.role IN ('campus_admin','moderator') AND m.org_id=p.campus_id)
    AND NOT bool_or(m.org_id=p.company_id) reviewer
  FROM mk.partnerships p JOIN mk.organizations c ON c.id=p.campus_id JOIN mk.organizations o ON o.id=p.company_id
  JOIN mk.memberships m ON m.org_id IN (p.campus_id,p.company_id) AND m.user_id=uid AND m.state='active'
  WHERE mk.eligible(p.campus_id,p.company_id)
  GROUP BY p.campus_id,p.company_id,c.name,o.name
 )
 SELECT jsonb_build_object('partners',coalesce((SELECT jsonb_agg(jsonb_build_object(
  'campusId',campus_id,'companyId',company_id,'campus',campus,'company',company) ORDER BY company,campus) FROM links WHERE recruiter),'[]'),
 'jobs',coalesce((SELECT jsonb_agg(jsonb_build_object(
 'id',l.id,'title',l.title,'company',x.company,'campus',x.campus,'city',l.city,'mode',l.mode,
 'weeks',l.duration_weeks,'description',l.description,'requirements',l.requirements,'closesAt',l.closes_at,
 'state',l.state,'version',l.version,'canReview',x.reviewer AND l.state='pending',
 'canEdit',x.recruiter AND l.state='returned',
 'reason',CASE WHEN x.recruiter AND l.state='returned' THEN (SELECT reason FROM mk.reviews WHERE listing_id=l.id ORDER BY listing_version DESC LIMIT 1) END,
 'canApply',x.student AND l.state='published' AND l.published_at<=now() AND l.closes_at>now()
 AND NOT EXISTS(SELECT FROM mk.applications a WHERE a.owner_id=uid AND a.listing_id=l.id)
 ) ORDER BY l.updated_at DESC,l.id) FROM links x JOIN mk.listings l USING(campus_id,company_id)
 WHERE l.channel='internal' AND (x.recruiter AND l.state IN ('pending','published','returned','closed')
 OR x.reviewer AND l.state='pending' OR x.student AND l.state='published' AND l.published_at<=now() AND l.closes_at>now())),'[]')));
END $$;

CREATE FUNCTION mk.recruitment_write(rid uuid, payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); item mk.listings; cmd text:=payload->>'action'; decision text:=payload->>'decision';
 campus uuid; company uuid; due timestamptz; old mk.request_keys; digest bytea; reason text:=btrim(payload->>'reason');
BEGIN
 IF uid IS NULL OR rid IS NULL OR cmd IS NULL OR cmd NOT IN ('send','review') THEN RAISE insufficient_privilege; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('recruitment:'||uid::text,0));
 IF payload ? 'id' THEN
  SELECT * INTO item FROM mk.listings WHERE id=(payload->>'id')::uuid AND channel='internal' FOR UPDATE;
  IF NOT FOUND THEN RAISE no_data_found; END IF;
  campus:=item.campus_id; company:=item.company_id;
 ELSE
  campus:=(payload->>'campusId')::uuid; company:=(payload->>'companyId')::uuid;
 END IF;
 IF NOT mk.eligible(campus,company) THEN RAISE insufficient_privilege; END IF;
 IF cmd='send' THEN
  PERFORM 1 FROM mk.memberships WHERE user_id=uid AND role='recruiter' AND org_id=company AND state='active' FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 ELSE
  IF item.id IS NULL OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
   OR EXISTS(SELECT FROM mk.memberships WHERE user_id=uid AND org_id=company AND state='active')
   OR EXISTS(SELECT FROM mk.audit_events WHERE actor_id=uid AND target_id=item.id AND action='listing.send')
   THEN RAISE insufficient_privilege; END IF;
  PERFORM 1 FROM mk.memberships WHERE user_id=uid AND role IN ('moderator','campus_admin') AND org_id=campus AND state='active' FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 END IF;
 digest:=sha256(convert_to(payload::text,'UTF8'));
 SELECT * INTO old FROM mk.request_keys WHERE actor_id=uid AND operation='recruitment' AND key=rid::text;
 IF FOUND THEN
  IF old.body_digest<>digest THEN RAISE unique_violation; END IF;
  RETURN jsonb_build_object('id',old.result_id,'version',old.result_version);
 END IF;
 IF item.id IS NOT NULL AND item.version IS DISTINCT FROM (payload->>'version')::integer THEN RAISE serialization_failure; END IF;
 IF cmd='send' THEN
  due:=((payload->>'deadline')::date+1)::timestamp AT TIME ZONE 'Asia/Jakarta';
  IF due<=clock_timestamp() OR (item.id IS NOT NULL AND item.state<>'returned') THEN RAISE check_violation; END IF;
  IF item.id IS NULL THEN
   INSERT INTO mk.listings(campus_id,company_id,title,description,requirements,city,mode,duration_weeks,channel,closes_at,"precision",state)
   VALUES(campus,company,payload->>'title',payload->>'description',payload->>'requirements',payload->>'city',payload->>'mode',
    (payload->>'weeks')::integer,'internal',due,'day','pending') RETURNING * INTO item;
  ELSE
   UPDATE mk.listings SET title=payload->>'title',description=payload->>'description',requirements=payload->>'requirements',
    city=payload->>'city',mode=payload->>'mode',duration_weeks=(payload->>'weeks')::integer,closes_at=due,"precision"='day',state='pending'
    WHERE id=item.id RETURNING * INTO item;
  END IF;
 ELSE
  IF item.state<>'pending' OR (decision='published' AND item.closes_at<=clock_timestamp()) THEN RAISE check_violation; END IF;
  INSERT INTO mk.reviews(listing_id,reviewer_id,listing_version,decision,reason) VALUES(item.id,uid,item.version,decision,reason);
  UPDATE mk.listings SET state=decision,published_at=CASE WHEN decision='published' THEN clock_timestamp() END WHERE id=item.id RETURNING * INTO item;
 END IF;
 INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id)
 VALUES(uid,CASE WHEN cmd='send' THEN company ELSE campus END,'listing.'||cmd,'listing',item.id,item.state,rid);
 INSERT INTO mk.request_keys(actor_id,operation,key,body_digest,result_id,result_version) VALUES(uid,'recruitment',rid::text,digest,item.id,item.version);
 RETURN jsonb_build_object('id',item.id,'version',item.version);
END $$;
REVOKE ALL ON FUNCTION mk.recruitment_board(),mk.recruitment_write(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.recruitment_board(),mk.recruitment_write(uuid,jsonb) TO mk_runtime;
CREATE FUNCTION mk.shared_cv(application uuid, file_id uuid, record_read boolean)
RETURNS TABLE("objectKey" text,size integer,digest text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor();
BEGIN
 RETURN QUERY SELECT v.object_key,v.byte_size,encode(v.content_digest,'hex')
 FROM mk.applications a JOIN mk.attachments t ON t.application_id=a.id AND t.owner_id=a.owner_id
 JOIN mk.document_versions v ON v.id=t.document_version_id AND v.owner_id=t.owner_id
 JOIN mk.documents d ON d.id=v.document_id AND d.archived_at IS NULL
 JOIN mk.users u ON u.id=a.owner_id AND u.state='active'
 WHERE a.id=application AND v.id=file_id AND a.kind='internal' AND a.consent_version='application-v1'
 AND a.consent_at IS NOT NULL AND a.status IN ('submitted','screening','test','interview','offered')
 AND t.revoked_at IS NULL AND d.kind='cv' AND v.scan_state='ready' AND v.content_digest IS NOT NULL
 AND uid<>a.owner_id AND mk.recruits(a.listing_id);
 IF FOUND AND record_read THEN
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
  VALUES(uid,'candidate.cv','application',application,'authorized',gen_random_uuid());
 END IF;
END $$;
REVOKE ALL ON FUNCTION mk.shared_cv(uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.shared_cv(uuid,uuid,boolean) TO mk_runtime;
COMMIT;
