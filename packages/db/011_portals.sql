BEGIN;
CREATE FUNCTION mk.staffing(campus uuid) RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor();
BEGIN
 IF current_setting('app.mfa',true) IS DISTINCT FROM 'true' OR NOT EXISTS(
 SELECT FROM mk.memberships WHERE user_id=uid AND org_id=campus AND role='campus_admin' AND state='active'
 ) THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(json_agg(json_build_object('id',l.id,'title',l.title,'company',o.name,'version',l.version,'state',l.state,
 'team',(SELECT coalesce(json_agg(json_build_object('id',m.id,'name',u.display_name,'enabled',a.id IS NOT NULL) ORDER BY u.display_name,m.id),'[]')
 FROM mk.memberships m JOIN mk.users u ON u.id=m.user_id
 LEFT JOIN mk.assignments a ON a.membership_id=m.id AND a.listing_id=l.id AND a.revoked_at IS NULL
 WHERE m.org_id=l.company_id AND m.role='recruiter' AND m.state='active' AND u.state='active' AND u.deleted_at IS NULL AND u.id<>uid))
 ORDER BY l.title,l.id),'[]')
 FROM mk.listings l JOIN mk.organizations o ON o.id=l.company_id
 WHERE l.campus_id=campus AND l.state IN ('published','closed') AND l.published_at<=statement_timestamp()
 AND mk.eligible(campus,l.company_id) AND NOT EXISTS(SELECT FROM mk.memberships WHERE user_id=uid AND org_id=l.company_id AND state='active'));
END $$;
REVOKE ALL ON FUNCTION mk.staffing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.staffing(uuid) TO mk_runtime;

-- Revocation survives reinstatement. Never restore a grant implicitly.
CREATE FUNCTION mk.drop_assignments() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE partner uuid; campus uuid; member uuid; organization uuid; person uuid;
BEGIN
 IF TG_TABLE_NAME='partnerships' THEN partner:=NEW.company_id; campus:=NEW.campus_id;
 ELSIF TG_TABLE_NAME='memberships' THEN member:=NEW.id;
 ELSIF TG_TABLE_NAME='organizations' THEN organization:=NEW.id;
 ELSIF TG_TABLE_NAME='users' THEN person:=NEW.id;
 ELSE RAISE EXCEPTION 'unknown trigger'; END IF;
 WITH revoked AS (
 UPDATE mk.assignments a SET revoked_at=clock_timestamp() FROM mk.listings l,mk.memberships m
 WHERE l.id=a.listing_id AND m.id=a.membership_id AND a.revoked_at IS NULL AND
 ((l.company_id=partner AND l.campus_id=campus) OR m.id=member OR organization IN (l.company_id,l.campus_id) OR m.user_id=person)
 RETURNING a.id,l.campus_id,l.id AS job),
 audit AS (INSERT INTO mk.audit_events(actor_id,org_id,action,target_type,target_id,result,trace_id,reason_code)
 SELECT mk.actor(),campus_id,'recruiter.assignment','assignment',id,'revoked',gen_random_uuid(),TG_TABLE_NAME FROM revoked)
 UPDATE mk.listings SET updated_at=now(), state=CASE WHEN state NOT IN ('closed','suspended') AND NOT mk.eligible(campus_id,company_id) THEN 'suspended' ELSE state END WHERE id IN (SELECT job FROM revoked);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION mk.drop_assignments() FROM PUBLIC;
CREATE TRIGGER revoke_partner AFTER UPDATE OF state,expires_at ON mk.partnerships FOR EACH ROW
 WHEN (NEW.state<>'verified' OR OLD.expires_at<=statement_timestamp() OR NEW.expires_at<=statement_timestamp()) EXECUTE FUNCTION mk.drop_assignments();
CREATE TRIGGER revoke_member AFTER UPDATE OF state,role ON mk.memberships FOR EACH ROW WHEN (NEW.state<>'active' OR NEW.role<>'recruiter') EXECUTE FUNCTION mk.drop_assignments();
CREATE TRIGGER revoke_org AFTER UPDATE OF state ON mk.organizations FOR EACH ROW WHEN (NEW.state<>'active') EXECUTE FUNCTION mk.drop_assignments();
CREATE TRIGGER revoke_person AFTER UPDATE OF state,deleted_at ON mk.users FOR EACH ROW WHEN (NEW.state<>'active' OR NEW.deleted_at IS NOT NULL) EXECUTE FUNCTION mk.drop_assignments();
COMMIT;
