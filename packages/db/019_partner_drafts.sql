BEGIN;
CREATE FUNCTION mk.partner_workspace() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('scopes',coalesce((SELECT jsonb_agg(jsonb_build_object('org',o.id,'company',o.name,'campus',c.id,'name',c.name) ORDER BY o.name,c.name)
 FROM mk.memberships m JOIN mk.organizations o ON o.id=m.org_id JOIN mk.partnerships p ON p.company_id=o.id JOIN mk.organizations c ON c.id=p.campus_id
 WHERE m.user_id=mk.actor() AND m.state='active' AND m.role='recruiter' AND mk.eligible(c.id,o.id)),'[]'::jsonb),
 'listings',coalesce((SELECT jsonb_agg(jsonb_build_object('id',l.id,'company',o.name,'campusName',c.name,'version',l.version,'state',l.state,'title',l.title,'city',l.city,
 'mode',CASE l.mode WHEN 'hybrid' THEN 'Hybrid' WHEN 'onsite' THEN 'Di kantor' ELSE 'Jarak jauh' END,
 'weeks',l.duration_weeks,'pay',l.benefits,'description',l.description,'requirements',l.requirements,
 'deadline',to_char((l.closes_at-interval '1 millisecond') AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD'),
 'reason',(SELECT r.reason FROM mk.reviews r WHERE r.listing_id=l.id AND l.state='returned' ORDER BY r.listing_version DESC LIMIT 1)) ORDER BY l.updated_at DESC)
 FROM mk.listings l JOIN mk.organizations o ON o.id=l.company_id JOIN mk.organizations c ON c.id=l.campus_id WHERE mk.recruits(l.id) AND l.channel='internal' AND l.state IN ('draft','returned','pending','published')
 AND EXISTS(SELECT FROM mk.audit_events a WHERE a.action='listing.create' AND a.target_id=l.id)),'[]'::jsonb))
 WHERE current_setting('app.role',true)='company' AND mk.actor() IS NOT NULL
$$;
CREATE FUNCTION mk.pending_listings(campus uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'version',l.version,'company',o.name,
 'description',l.description,'requirements',l.requirements,'city',l.city,'mode',l.mode,'weeks',l.duration_weeks,
 'pay',l.benefits,'closesAt',l.closes_at) ORDER BY l.updated_at,l.id),'[]'::jsonb)
 FROM mk.listings l JOIN mk.organizations o ON o.id=l.company_id WHERE l.campus_id=campus AND l.channel='internal'
 AND l.state='pending' AND EXISTS(SELECT FROM mk.audit_events a WHERE a.action='listing.create' AND a.target_id=l.id) AND mk.eligible(campus,l.company_id) AND current_setting('app.role',true)='campus_admin'
 AND current_setting('app.mfa',true)='true'
 AND EXISTS(SELECT FROM mk.memberships m WHERE m.user_id=mk.actor() AND m.org_id=campus AND m.role='campus_admin' AND m.state='active')
 AND NOT EXISTS(SELECT FROM mk.memberships m WHERE m.user_id=mk.actor() AND m.org_id=l.company_id AND m.state='active')
 AND NOT EXISTS(SELECT FROM mk.audit_events a WHERE a.target_id=l.id AND a.actor_id=mk.actor() AND a.action IN ('listing.create','listing.edit','listing.submit'))
$$;
CREATE FUNCTION mk.partner_change(input jsonb) RETURNS TABLE(id uuid,version integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); op text:=input->>'type'; company uuid; campus uuid; member uuid;
 item mk.listings; form jsonb:=input->'data'; finish timestamptz; memo mk.request_keys; digest bytea;
BEGIN
 IF uid IS NULL OR op IS NULL OR op NOT IN ('create','edit','submit','review') THEN RAISE EXCEPTION 'denied' USING ERRCODE='42501'; END IF;
 IF op='create' THEN
   company:=(input->>'org')::uuid; campus:=(input->>'campus')::uuid;
 ELSE
   SELECT * INTO item FROM mk.listings l WHERE l.id=(input->>'id')::uuid AND l.channel='internal' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'missing' USING ERRCODE='P0002'; END IF;
   company:=item.company_id; campus:=item.campus_id;
 END IF;
 PERFORM FROM mk.partnerships p JOIN mk.organizations o ON o.id=p.company_id JOIN mk.organizations c ON c.id=p.campus_id
   WHERE p.campus_id=campus AND p.company_id=company FOR SHARE OF p,o,c;
 IF NOT FOUND OR NOT mk.eligible(campus,company) THEN RAISE EXCEPTION 'denied' USING ERRCODE='42501'; END IF;
 IF op<>'create' AND NOT EXISTS(SELECT FROM mk.audit_events a WHERE a.action='listing.create' AND a.target_id=item.id) THEN
   RAISE EXCEPTION 'missing' USING ERRCODE='P0002'; END IF;
 IF op='review' THEN
   IF coalesce(input->>'decision','') NOT IN ('published','returned') OR coalesce(length(btrim(input->>'reason')),0) NOT BETWEEN 1 AND 600 THEN
     RAISE EXCEPTION 'invalid review' USING ERRCODE='23514'; END IF;
   PERFORM FROM mk.memberships m WHERE m.user_id=uid AND m.org_id=campus AND m.role='campus_admin' AND m.state='active' FOR SHARE;
   IF NOT FOUND OR current_setting('app.role',true) IS DISTINCT FROM 'campus_admin' OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
    OR campus IS DISTINCT FROM (input->>'campus')::uuid OR EXISTS(SELECT FROM mk.memberships m WHERE m.user_id=uid AND m.org_id=company AND m.state='active')
    OR EXISTS(SELECT FROM mk.audit_events a WHERE a.actor_id=uid AND a.target_id=item.id AND a.action IN ('listing.create','listing.edit','listing.submit'))
   THEN RAISE EXCEPTION 'denied' USING ERRCODE='42501'; END IF;
 ELSE
   SELECT m.id INTO member FROM mk.memberships m WHERE m.user_id=uid AND m.org_id=company AND m.role='recruiter' AND m.state='active' FOR SHARE;
   IF NOT FOUND OR current_setting('app.role',true) IS DISTINCT FROM 'company' OR (op<>'create' AND NOT mk.recruits(item.id)) THEN
     RAISE EXCEPTION 'denied' USING ERRCODE='42501'; END IF;
 END IF;
 IF op IN ('create','submit') THEN
   IF input->>'key' IS NULL THEN RAISE EXCEPTION 'invalid key' USING ERRCODE='23514'; END IF;
   digest:=sha256(convert_to(input::text,'UTF8'));
   PERFORM pg_advisory_xact_lock(hashtextextended('draft:'||uid::text,0));
   SELECT * INTO memo FROM mk.request_keys k WHERE k.actor_id=uid AND k.operation='listing:'||op AND k.key=input->>'key';
   IF FOUND THEN
     IF NOT mk.recruits(memo.result_id) THEN RAISE EXCEPTION 'denied' USING ERRCODE='42501'; END IF;
     IF memo.body_digest<>digest THEN RAISE EXCEPTION 'key conflict' USING ERRCODE='23505'; END IF;
     RETURN QUERY SELECT memo.result_id,memo.result_version; RETURN;
   END IF;
 END IF;
 IF op<>'create' AND item.version IS DISTINCT FROM (input->>'version')::integer THEN RAISE EXCEPTION 'stale' USING ERRCODE='40001'; END IF;
 IF op IN ('create','edit') THEN
   finish:=((form->>'deadline')::date+1)::timestamp AT TIME ZONE 'Asia/Jakarta';
   IF finish IS NULL OR finish<=statement_timestamp() THEN RAISE EXCEPTION 'expired' USING ERRCODE='23514'; END IF;
   IF op='create' THEN
     INSERT INTO mk.listings(campus_id,company_id,title,description,requirements,mode,city,duration_weeks,benefits,channel,closes_at,"precision")
     VALUES(campus,company,form->>'title',form->>'description',form->>'requirements',
       CASE form->>'mode' WHEN 'Hybrid' THEN 'hybrid' WHEN 'Di kantor' THEN 'onsite' ELSE 'remote' END,
       form->>'city',(form->>'weeks')::integer,form->>'pay','internal',finish,'day') RETURNING * INTO item;
     INSERT INTO mk.assignments(listing_id,membership_id) VALUES(item.id,member);
   ELSE
     IF item.state NOT IN ('draft','returned','published') OR EXISTS(SELECT FROM mk.applications a WHERE a.listing_id=item.id) THEN
       RAISE EXCEPTION 'locked' USING ERRCODE='23514'; END IF;
     UPDATE mk.listings l SET title=form->>'title',description=form->>'description',requirements=form->>'requirements',
       mode=CASE form->>'mode' WHEN 'Hybrid' THEN 'hybrid' WHEN 'Di kantor' THEN 'onsite' ELSE 'remote' END,
       city=form->>'city',duration_weeks=(form->>'weeks')::integer,benefits=form->>'pay',closes_at=finish,"precision"='day',state='draft',published_at=NULL
       WHERE l.id=item.id RETURNING * INTO item;
   END IF;
 ELSIF op='submit' THEN
   IF item.state NOT IN ('draft','returned') OR item.closes_at<=statement_timestamp() THEN RAISE EXCEPTION 'closed' USING ERRCODE='23514'; END IF;
   UPDATE mk.listings l SET state='pending' WHERE l.id=item.id RETURNING * INTO item;
 ELSE
   IF item.state<>'pending' OR (input->>'decision'='published' AND item.closes_at<=statement_timestamp()) THEN RAISE EXCEPTION 'closed' USING ERRCODE='23514'; END IF;
   INSERT INTO mk.reviews(listing_id,reviewer_id,listing_version,decision,reason) VALUES(item.id,uid,item.version,input->>'decision',input->>'reason');
   UPDATE mk.listings l SET state=input->>'decision',published_at=CASE WHEN input->>'decision'='published' THEN now() END WHERE l.id=item.id RETURNING * INTO item;
 END IF;
 IF op IN ('create','submit') THEN
   INSERT INTO mk.request_keys(actor_id,operation,key,body_digest,result_id,result_version) VALUES(uid,'listing:'||op,input->>'key',digest,item.id,item.version);
 END IF;
 INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id) VALUES(uid,campus,'listing.'||op,'listing',item.id,item.state,gen_random_uuid());
 RETURN QUERY SELECT item.id,item.version;
END $$;
REVOKE ALL ON FUNCTION mk.partner_workspace(),mk.pending_listings(uuid),mk.partner_change(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.partner_workspace(),mk.pending_listings(uuid),mk.partner_change(jsonb) TO mk_runtime;
COMMIT;
