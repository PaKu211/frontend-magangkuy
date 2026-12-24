BEGIN;
CREATE TABLE mk.announcements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campus_id uuid NOT NULL REFERENCES mk.organizations,
 author_id uuid NOT NULL REFERENCES mk.users,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 140),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 4000),
 published_at timestamptz NOT NULL DEFAULT now(),
 withdrawn_at timestamptz,
 version integer NOT NULL DEFAULT 1
);
ALTER TABLE mk.announcements ENABLE ROW LEVEL SECURITY;
CREATE INDEX announcements_published ON mk.announcements(published_at DESC,id DESC) WHERE withdrawn_at IS NULL;
CREATE TABLE mk.publication_requests (
 actor_id uuid NOT NULL REFERENCES mk.users,
 request_key uuid NOT NULL,
 campus_id uuid NOT NULL REFERENCES mk.organizations,
 payload jsonb NOT NULL,
 target_id uuid,
 PRIMARY KEY(actor_id,request_key)
);
ALTER TABLE mk.publication_requests ENABLE ROW LEVEL SECURITY;

CREATE VIEW mk.public_announcements WITH (security_barrier=true) AS
 SELECT a.id,o.name AS campus,a.title,a.body,
 to_char(a.published_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "publishedAt"
 FROM mk.announcements a JOIN mk.organizations o ON o.id=a.campus_id
 WHERE a.withdrawn_at IS NULL AND a.published_at<=statement_timestamp()
 AND o.kind='university' AND o.state='active';
REVOKE ALL ON mk.public_announcements FROM PUBLIC;
GRANT SELECT ON mk.public_announcements TO mk_runtime;

CREATE FUNCTION mk.publishing_context() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'companies',
   (SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY c.name),'[]'::jsonb)
    FROM mk.organizations c WHERE c.kind='company' AND mk.eligible(o.id,c.id)
    AND NOT EXISTS(SELECT FROM mk.memberships x WHERE x.user_id=mk.actor() AND x.org_id=c.id AND x.state='active'))
 ) ORDER BY o.name),'[]'::jsonb)
 FROM mk.organizations o JOIN mk.memberships m ON m.org_id=o.id
 WHERE m.user_id=mk.actor() AND m.role='campus_admin' AND m.state='active'
 AND o.kind='university' AND o.state='active'
 AND current_setting('app.role',true)='campus_admin'
$$;
REVOKE ALL ON FUNCTION mk.publishing_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.publishing_context() TO mk_runtime;

CREATE FUNCTION mk.publish_campus(campus uuid,request uuid,input jsonb)
RETURNS TABLE(id uuid,version integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); kind text:=input->>'kind'; target uuid; prior mk.publication_requests;
 company uuid; allowed text[]; deadline timestamptz; link text:=input->>'sourceUrl';
BEGIN
 IF uid IS NULL OR current_setting('app.mfa',true) IS DISTINCT FROM 'true'
 OR current_setting('app.role',true) IS DISTINCT FROM 'campus_admin' THEN
   RAISE EXCEPTION 'administrator MFA required' USING ERRCODE='42501';
 END IF;
 PERFORM 1 FROM mk.memberships m JOIN mk.organizations o ON o.id=m.org_id
 WHERE m.user_id=uid AND m.org_id=campus AND m.role='campus_admin' AND m.state='active'
 AND o.kind='university' AND o.state='active' FOR SHARE OF m,o;
 IF NOT FOUND THEN RAISE EXCEPTION 'campus access denied' USING ERRCODE='42501'; END IF;
 allowed:=CASE kind
 WHEN 'company' THEN ARRAY['kind','name','reason']
 WHEN 'announcement' THEN ARRAY['kind','title','body','reason']
 WHEN 'listing' THEN ARRAY['kind','title','companyId','description','requirements','city','mode','sourceUrl','closesAt','reason']
 END;
 IF input IS NULL OR jsonb_typeof(input)<>'object' OR allowed IS NULL
 OR NOT input ?& allowed OR EXISTS(SELECT FROM jsonb_object_keys(input) k WHERE NOT k=ANY(allowed))
 OR EXISTS(SELECT FROM jsonb_each(input) e WHERE jsonb_typeof(e.value)<>'string')
 OR length(btrim(input->>'reason')) NOT BETWEEN 1 AND 600 THEN
   RAISE EXCEPTION 'invalid publication' USING ERRCODE='23514';
 END IF;
 INSERT INTO mk.publication_requests(actor_id,request_key,campus_id,payload)
 VALUES(uid,request,campus,input) ON CONFLICT DO NOTHING;
 SELECT * INTO prior FROM mk.publication_requests r WHERE r.actor_id=uid AND r.request_key=request FOR UPDATE;
 IF prior.campus_id<>campus OR prior.payload<>input THEN
   RAISE EXCEPTION 'request key reused' USING ERRCODE='23505';
 END IF;
 IF prior.target_id IS NOT NULL THEN RETURN QUERY SELECT prior.target_id,1; RETURN; END IF;
 IF kind='company' THEN
   IF length(btrim(input->>'name')) NOT BETWEEN 1 AND 140 THEN
     RAISE EXCEPTION 'invalid company' USING ERRCODE='23514';
   END IF;
   target:=gen_random_uuid();
   INSERT INTO mk.organizations(id,kind,name,slug,state)
   VALUES(target,'company',btrim(input->>'name'),'campus-partner-'||target::text,'active');
   INSERT INTO mk.partnerships(campus_id,company_id,state,reviewed_by,reviewed_at,reason)
   VALUES(campus,target,'verified',uid,now(),btrim(input->>'reason'));
 ELSIF kind='announcement' THEN
   INSERT INTO mk.announcements(campus_id,author_id,title,body)
   VALUES(campus,uid,btrim(input->>'title'),btrim(input->>'body')) RETURNING mk.announcements.id INTO target;
 ELSE
   company:=(input->>'companyId')::uuid;
   PERFORM 1 FROM mk.partnerships p JOIN mk.organizations o ON o.id=p.company_id
   WHERE p.campus_id=campus AND p.company_id=company AND mk.eligible(campus,company) FOR SHARE OF p,o;
   IF NOT FOUND OR EXISTS(SELECT FROM mk.memberships m WHERE m.user_id=uid AND m.org_id=company AND m.state='active') THEN
     RAISE EXCEPTION 'partner unavailable' USING ERRCODE='42501';
   END IF;
   deadline:=(input->>'closesAt')::timestamptz;
   IF deadline<=statement_timestamp() OR link!~'^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$'
   OR length(link)>2000 OR length(btrim(input->>'description')) NOT BETWEEN 1 AND 4000
   OR length(btrim(input->>'requirements')) NOT BETWEEN 1 AND 4000
   OR length(btrim(input->>'city')) NOT BETWEEN 1 AND 140 THEN
     RAISE EXCEPTION 'invalid listing' USING ERRCODE='23514';
   END IF;
   INSERT INTO mk.listings(campus_id,company_id,title,description,requirements,city,mode,
     channel,source_url,closes_at,state,published_at,checked_at)
   VALUES(campus,company,btrim(input->>'title'),btrim(input->>'description'),btrim(input->>'requirements'),
     btrim(input->>'city'),input->>'mode','redirect',link,deadline,'published',now(),now())
   RETURNING mk.listings.id INTO target;
 END IF;
 INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id,reason_code)
 VALUES(uid,campus,'campus.publish',kind,target,'published',request,btrim(input->>'reason'));
 UPDATE mk.publication_requests r SET target_id=target WHERE r.actor_id=uid AND r.request_key=request;
 RETURN QUERY SELECT target,1;
END $$;
REVOKE ALL ON FUNCTION mk.publish_campus(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.publish_campus(uuid,uuid,jsonb) TO mk_runtime;
COMMIT;
