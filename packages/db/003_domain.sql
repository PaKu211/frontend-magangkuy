-- Run as the owner of mk, never as mk_runtime. All changes commit together.
BEGIN;
SET LOCAL search_path = pg_catalog, mk;

CREATE TABLE mk.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL,
  campus_kind text GENERATED ALWAYS AS ('university'::text) STORED,
  code text NOT NULL CHECK (btrim(code) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY (campus_id,campus_kind) REFERENCES mk.organizations(id,kind),
  UNIQUE (campus_id,code), UNIQUE (id,campus_id)
);
ALTER TABLE mk.programs ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.programs
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.student_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES mk.users,
  campus_id uuid NOT NULL,
  member_role text GENERATED ALWAYS AS ('student'::text) STORED,
  program_id uuid,
  student_ref bytea,
  semester smallint CHECK (semester > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (user_id,campus_id),
  FOREIGN KEY (user_id,campus_id,member_role) REFERENCES mk.memberships(user_id,org_id,role),
  FOREIGN KEY (program_id,campus_id) REFERENCES mk.programs(id,campus_id)
);
ALTER TABLE mk.student_profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.student_profiles
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.partnerships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL,
  campus_kind text GENERATED ALWAYS AS ('university'::text) STORED,
  company_id uuid NOT NULL,
  company_kind text GENERATED ALWAYS AS ('company'::text) STORED,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','verified','rejected','suspended')),
  reviewed_by uuid REFERENCES mk.users,
  reviewed_at timestamptz,
  expires_at timestamptz,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (campus_id,company_id),
  FOREIGN KEY (campus_id,campus_kind) REFERENCES mk.organizations(id,kind),
  FOREIGN KEY (company_id,company_kind) REFERENCES mk.organizations(id,kind),
  CHECK (state='pending' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
    AND nullif(btrim(reason),'') IS NOT NULL))
);
ALTER TABLE mk.partnerships ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.partnerships
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL,
  company_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 140),
  description text NOT NULL CHECK (btrim(description)<>''),
  requirements text NOT NULL CHECK (btrim(requirements)<>''),
  benefits text,
  mode text NOT NULL CHECK (mode IN ('remote','hybrid','onsite')),
  city text,
  duration_weeks integer CHECK (duration_weeks BETWEEN 1 AND 52),
  pay_type text NOT NULL DEFAULT 'unknown' CHECK (pay_type IN ('unknown','paid','unpaid')),
  pay_min bigint CHECK (pay_min>=0),
  pay_max bigint CHECK (pay_max>=0),
  pay_period text,
  channel text NOT NULL CHECK (channel IN ('internal','redirect')),
  source_url text CHECK (source_url ~ '^https://[^[:space:]/]+[^[:space:]]*$'),
  checked_at timestamptz,
  closes_at timestamptz,
  source_zone text NOT NULL DEFAULT 'Asia/Jakarta',
  "precision" text NOT NULL DEFAULT 'instant' CHECK ("precision" IN ('day','instant','unknown')),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','pending','published','returned','suspended','closed')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY (campus_id,company_id) REFERENCES mk.partnerships(campus_id,company_id),
  CHECK (pay_max>=pay_min),
  CHECK (channel<>'redirect' OR source_url IS NOT NULL),
  CHECK (channel<>'internal' OR closes_at IS NOT NULL),
  CHECK (state<>'published' OR published_at IS NOT NULL)
);
ALTER TABLE mk.listings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.listings
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES mk.listings,
  membership_id uuid NOT NULL REFERENCES mk.memberships,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (listing_id,membership_id)
);
ALTER TABLE mk.assignments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.assignments
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.bookmarks (
  user_id uuid NOT NULL REFERENCES mk.users,
  listing_id uuid NOT NULL REFERENCES mk.listings,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,listing_id)
);
ALTER TABLE mk.bookmarks ENABLE ROW LEVEL SECURITY;

CREATE DOMAIN mk.stage AS text CHECK (VALUE IN (
  'preparing','submitted','screening','test','interview','offered','accepted','declined','rejected','withdrawn'
));
CREATE TABLE mk.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mk.users,
  listing_id uuid REFERENCES mk.listings,
  kind text NOT NULL CHECK (kind IN ('external','internal')),
  title_snapshot text NOT NULL CHECK (btrim(title_snapshot)<>''),
  company_snapshot text NOT NULL CHECK (btrim(company_snapshot)<>''),
  source_url text CHECK (source_url ~ '^https://[^[:space:]/]+[^[:space:]]*$'),
  closes_at timestamptz,
  status mk.stage NOT NULL,
  submitted_at timestamptz,
  archived_at timestamptz,
  consent_version text,
  consent_at timestamptz,
  shared_profile jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (id,owner_id),
  CHECK ((status='preparing')=(submitted_at IS NULL)),
  CHECK ((kind='external' AND listing_id IS NULL AND shared_profile IS NULL
    AND consent_at IS NULL AND consent_version IS NULL)
    OR (kind='internal' AND listing_id IS NOT NULL AND submitted_at IS NOT NULL
    AND consent_at IS NOT NULL AND nullif(btrim(consent_version),'') IS NOT NULL
    AND shared_profile IS NOT NULL AND jsonb_typeof(shared_profile)='object'
    AND shared_profile ? 'name' AND jsonb_typeof(shared_profile->'name')='string'
    AND (NOT shared_profile ? 'program' OR jsonb_typeof(shared_profile->'program')='string')
    AND shared_profile - 'name' - 'program' = '{}'::jsonb))
);
ALTER TABLE mk.applications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.applications
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES mk.applications,
  seq integer NOT NULL CHECK (seq>0),
  from_status mk.stage,
  to_status mk.stage NOT NULL,
  actor_id uuid REFERENCES mk.users,
  origin text NOT NULL CHECK (origin IN ('self','partner','system')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  reason_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id,seq), CHECK ((seq=1)=(from_status IS NULL))
);
ALTER TABLE mk.status_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE mk.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000 AND btrim(body)<>''),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY (application_id,owner_id) REFERENCES mk.applications(id,owner_id)
);
ALTER TABLE mk.notes ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.notes
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES mk.listings,
  reporter_id uuid NOT NULL REFERENCES mk.users,
  category text NOT NULL CHECK (btrim(category)<>''),
  details text CHECK (length(details)<=1000),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','investigating','resolved','dismissed')),
  reviewer_id uuid REFERENCES mk.users,
  resolution text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (reporter_id,listing_id),
  CHECK (state NOT IN ('resolved','dismissed') OR (reviewer_id IS NOT NULL
    AND nullif(btrim(resolution),'') IS NOT NULL AND resolved_at IS NOT NULL))
);
ALTER TABLE mk.reports ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.reports
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES mk.listings,
  reviewer_id uuid NOT NULL REFERENCES mk.users,
  listing_version integer NOT NULL CHECK (listing_version>0),
  decision text NOT NULL CHECK (decision IN ('published','returned')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 600),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id,listing_version)
);
ALTER TABLE mk.reviews ENABLE ROW LEVEL SECURITY;

CREATE TABLE mk.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mk.users,
  kind text NOT NULL CHECK (kind IN ('cv','portfolio','transcript','letter')),
  label text NOT NULL CHECK (btrim(label)<>''),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (id,owner_id)
);
ALTER TABLE mk.documents ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.documents
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision>0),
  object_key text NOT NULL UNIQUE CHECK (btrim(object_key)<>''),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
  media_type text NOT NULL CHECK (media_type='application/pdf'),
  scan_state text NOT NULL DEFAULT 'quarantine' CHECK (scan_state IN ('quarantine','ready','blocked','purged')),
  purged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY (document_id,owner_id) REFERENCES mk.documents(id,owner_id),
  UNIQUE (document_id,revision), UNIQUE (id,owner_id),
  CHECK ((scan_state='purged')=(purged_at IS NOT NULL))
);
ALTER TABLE mk.document_versions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.document_versions
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.attachments (
  application_id uuid NOT NULL,
  document_version_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  shared_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (application_id,document_version_id),
  FOREIGN KEY (application_id,owner_id) REFERENCES mk.applications(id,owner_id),
  FOREIGN KEY (document_version_id,owner_id) REFERENCES mk.document_versions(id,owner_id)
);
ALTER TABLE mk.attachments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.attachments
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mk.users,
  application_id uuid,
  listing_id uuid,
  kind text NOT NULL CHECK (kind IN ('apply','test','interview','follow')),
  due_at timestamptz NOT NULL,
  zone text NOT NULL DEFAULT 'Asia/Jakarta',
  state text NOT NULL DEFAULT 'scheduled' CHECK (state IN ('scheduled','cancelled','fired')),
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app','email')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (num_nonnulls(application_id,listing_id)=1),
  CHECK (listing_id IS NULL OR kind='apply'),
  FOREIGN KEY (application_id,owner_id) REFERENCES mk.applications(id,owner_id),
  FOREIGN KEY (owner_id,listing_id) REFERENCES mk.bookmarks(user_id,listing_id) ON DELETE CASCADE
);
ALTER TABLE mk.reminders ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.reminders
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES mk.users,
  event_key text NOT NULL,
  type text NOT NULL,
  resource_id uuid NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (user_id,event_key)
);
ALTER TABLE mk.notifications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.notifications
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('in_app','email')),
  aggregate_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','leased','delivered','dead')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts>=0),
  next_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (event_key,channel), CHECK ((state='leased')=(lease_until IS NOT NULL))
);
ALTER TABLE mk.outbox ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.outbox
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.request_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES mk.users,
  operation text NOT NULL,
  key text NOT NULL,
  body_digest bytea NOT NULL,
  result_id uuid,
  expires_at timestamptz NOT NULL DEFAULT (now()+interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (actor_id,operation,key), CHECK (expires_at>=created_at+interval '24 hours')
);
ALTER TABLE mk.request_keys ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.request_keys
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.ai_usage (
  bucket text NOT NULL,
  day_utc date NOT NULL,
  count integer NOT NULL DEFAULT 0 CHECK (count>=0),
  units bigint NOT NULL DEFAULT 0 CHECK (units>=0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (bucket,day_utc)
);
ALTER TABLE mk.ai_usage ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.ai_usage
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();

CREATE TABLE mk.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES mk.users,
  org_id uuid REFERENCES mk.organizations,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  result text NOT NULL,
  trace_id uuid NOT NULL,
  reason_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mk.audit_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE mk.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mk.users,
  kind text NOT NULL CHECK (kind IN ('export','erase')),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','processing','completed','rejected','cancelled')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  reason_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK ((state IN ('completed','rejected','cancelled'))=(completed_at IS NOT NULL))
);
ALTER TABLE mk.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER bump_version BEFORE UPDATE ON mk.privacy_requests
  FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();
CREATE UNIQUE INDEX one_submission ON mk.applications(owner_id,listing_id) WHERE kind='internal';
CREATE INDEX my_active ON mk.applications(owner_id,updated_at DESC,id DESC) WHERE archived_at IS NULL;
CREATE INDEX open_positions ON mk.listings(campus_id,published_at DESC,id DESC) WHERE state='published';
CREATE INDEX candidates ON mk.applications(listing_id,status,submitted_at DESC) WHERE kind='internal';
CREATE INDEX private_notes ON mk.notes(owner_id,application_id);
CREATE INDEX owner_documents ON mk.documents(owner_id,created_at DESC);
CREATE INDEX inbox ON mk.notifications(user_id,created_at DESC);
CREATE INDEX due_reminders ON mk.reminders(due_at,id) WHERE state='scheduled';
CREATE UNIQUE INDEX scheduled_once ON mk.reminders(owner_id,application_id,listing_id,kind,due_at,channel)
  NULLS NOT DISTINCT WHERE state='scheduled';
CREATE INDEX pending_delivery ON mk.outbox(next_at,id) WHERE state='pending';
CREATE INDEX reports_queue ON mk.reports(listing_id,state);
CREATE UNIQUE INDEX open_privacy ON mk.privacy_requests(owner_id,kind) WHERE state IN ('pending','processing');

-- Context is supplied by the verified API inside the current transaction only.
CREATE FUNCTION mk.actor() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog AS $$
  SELECT id FROM mk.users WHERE id=nullif(current_setting('app.user_id',true),'')::uuid
    AND state='active' AND deleted_at IS NULL
$$;
CREATE FUNCTION mk.eligible(campus uuid,company uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (SELECT FROM mk.partnerships p
    JOIN mk.organizations c ON c.id=p.campus_id AND c.state='active'
    JOIN mk.organizations o ON o.id=p.company_id AND o.state='active'
    WHERE p.campus_id=campus AND p.company_id=company AND p.state='verified'
      AND (p.expires_at IS NULL OR p.expires_at>statement_timestamp()))
$$;
CREATE FUNCTION mk.recruits(position_id uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (SELECT FROM mk.assignments a JOIN mk.listings l ON l.id=a.listing_id
    JOIN mk.memberships m ON m.id=a.membership_id AND m.org_id=l.company_id
    WHERE a.listing_id=position_id AND a.revoked_at IS NULL AND m.user_id=mk.actor()
      AND m.role='recruiter' AND m.state='active' AND mk.eligible(l.campus_id,l.company_id))
$$;
CREATE FUNCTION mk.check_assignment() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.revoked_at IS NULL AND NOT EXISTS (
    SELECT FROM mk.memberships m JOIN mk.listings l ON l.company_id=m.org_id
    JOIN mk.users u ON u.id=m.user_id AND u.state='active'
    WHERE m.id=NEW.membership_id AND l.id=NEW.listing_id AND m.role='recruiter'
      AND m.state='active' AND mk.eligible(l.campus_id,l.company_id)
  ) THEN RAISE EXCEPTION 'invalid assignment' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_assignment BEFORE INSERT OR UPDATE ON mk.assignments
  FOR EACH ROW EXECUTE FUNCTION mk.check_assignment();

CREATE FUNCTION mk.check_listing() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.channel='internal' AND NEW.state NOT IN ('closed','suspended')
    AND NOT mk.eligible(NEW.campus_id,NEW.company_id)
  THEN RAISE EXCEPTION 'inactive partnership' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_listing BEFORE INSERT OR UPDATE ON mk.listings
  FOR EACH ROW EXECUTE FUNCTION mk.check_listing();

CREATE FUNCTION mk.check_attachment() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.revoked_at IS NULL AND NOT EXISTS (
    SELECT FROM mk.applications a JOIN mk.document_versions v ON v.owner_id=a.owner_id
    JOIN mk.documents d ON d.id=v.document_id AND d.archived_at IS NULL
    WHERE a.id=NEW.application_id AND a.kind='internal' AND a.status<>'withdrawn'
      AND v.id=NEW.document_version_id AND v.scan_state='ready' AND v.owner_id=NEW.owner_id
    FOR SHARE OF v,d
  ) THEN RAISE EXCEPTION 'invalid attachment' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_attachment BEFORE INSERT OR UPDATE ON mk.attachments
  FOR EACH ROW EXECUTE FUNCTION mk.check_attachment();

-- Only the application owner can read the raw row. Recruitment uses an explicit projection.
CREATE FUNCTION mk.candidate_list(position_id uuid)
RETURNS TABLE(id uuid, name text, program text, stage text, version integer, files jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT a.id,a.shared_profile->>'name',a.shared_profile->>'program',a.status::text,a.version,
    coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'kind',d.kind,'revision',v.revision))
      FROM mk.attachments t JOIN mk.document_versions v ON v.id=t.document_version_id
      JOIN mk.documents d ON d.id=v.document_id
      WHERE t.application_id=a.id AND t.revoked_at IS NULL AND v.scan_state='ready'),'[]'::jsonb)
  FROM mk.applications a JOIN mk.users u ON u.id=a.owner_id AND u.state='active'
  WHERE a.listing_id=position_id AND a.kind='internal' AND a.status<>'withdrawn'
    AND mk.recruits(position_id)
$$;

-- Serialize writes on the application. No direct role can append or rewrite history.
CREATE FUNCTION mk.record_stage() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE prior text; sequence_no integer; event text; who uuid := mk.actor();
BEGIN
  IF TG_OP='UPDATE' THEN
    prior := OLD.status;
    IF prior=NEW.status THEN RETURN NEW; END IF;
    IF NOT (CASE prior
      WHEN 'preparing' THEN NEW.status='submitted'
      WHEN 'submitted' THEN NEW.status IN ('screening','test','interview','offered','rejected','withdrawn')
      WHEN 'screening' THEN NEW.status IN ('test','interview','offered','rejected','withdrawn')
      WHEN 'test' THEN NEW.status IN ('interview','offered','rejected','withdrawn')
      WHEN 'interview' THEN NEW.status IN ('test','offered','rejected','withdrawn')
      WHEN 'offered' THEN NEW.status IN ('accepted','declined','withdrawn')
      ELSE false END)
    THEN RAISE EXCEPTION 'invalid transition' USING ERRCODE='23514'; END IF;
  ELSIF NEW.status NOT IN ('preparing','submitted') THEN
    RAISE EXCEPTION 'invalid initial stage' USING ERRCODE='23514';
  END IF;
  SELECT coalesce(max(seq),0)+1 INTO sequence_no FROM mk.status_events WHERE application_id=NEW.id;
  INSERT INTO mk.status_events(application_id,seq,from_status,to_status,actor_id,origin)
    VALUES(NEW.id,sequence_no,prior,NEW.status,who,
      CASE WHEN who IS NULL THEN 'system' WHEN who=NEW.owner_id THEN 'self' ELSE 'partner' END);
  IF NEW.status='withdrawn' THEN
    UPDATE mk.attachments SET revoked_at=now() WHERE application_id=NEW.id AND revoked_at IS NULL;
  END IF;
  IF NEW.status<>'preparing' THEN
    UPDATE mk.reminders SET state='cancelled' WHERE owner_id=NEW.owner_id AND state='scheduled'
      AND (application_id=NEW.id OR listing_id=NEW.listing_id)
      AND (kind='apply' OR NEW.status IN ('withdrawn','accepted','rejected','declined'));
  END IF;
  IF NEW.kind='internal' THEN
    event := NEW.id::text || ':' || sequence_no::text;
    INSERT INTO mk.outbox(event_key,channel,aggregate_id) VALUES(event,'in_app',NEW.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER record_stage AFTER INSERT OR UPDATE OF status ON mk.applications
  FOR EACH ROW EXECUTE FUNCTION mk.record_stage();

CREATE FUNCTION mk.advance(application uuid,expected integer,destination mk.stage)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a mk.applications; uid uuid := mk.actor(); result integer;
BEGIN
  SELECT * INTO a FROM mk.applications WHERE id=application FOR UPDATE;
  IF NOT FOUND OR uid IS NULL OR NOT (
    (a.owner_id=uid AND (a.kind='external' OR destination IN ('accepted','declined','withdrawn')))
    OR (a.kind='internal' AND a.owner_id<>uid AND mk.recruits(a.listing_id)
        AND destination IN ('screening','test','interview','offered','rejected'))
  ) OR destination IS NULL THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
  IF a.version IS DISTINCT FROM expected THEN RAISE EXCEPTION 'stale version' USING ERRCODE='40001'; END IF;
  IF a.status=destination THEN RAISE EXCEPTION 'unchanged stage' USING ERRCODE='23514'; END IF;
  UPDATE mk.applications SET status=destination,submitted_at=coalesce(submitted_at,clock_timestamp())
    WHERE id=application RETURNING version INTO result;
  RETURN result;
END $$;

-- The API validates the policy version and confirmation before calling this operation.
CREATE FUNCTION mk.submit_internal(position_id uuid,expected integer,policy_version text,
  confirmed boolean,versions uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE l mk.listings; uid uuid := mk.actor(); receipt uuid; profile jsonb; company text; sent timestamptz;
BEGIN
  SELECT * INTO l FROM mk.listings WHERE id=position_id FOR UPDATE;
  IF NOT FOUND OR uid IS NULL OR l.channel<>'internal' OR l.state<>'published'
    OR confirmed IS NOT TRUE OR nullif(btrim(policy_version),'') IS NULL
    OR coalesce(cardinality(versions),0) NOT BETWEEN 1 AND 4
  THEN RAISE EXCEPTION 'submission denied' USING ERRCODE='42501'; END IF;
  IF l.version IS DISTINCT FROM expected THEN RAISE EXCEPTION 'stale listing' USING ERRCODE='40001'; END IF;
  SELECT jsonb_strip_nulls(jsonb_build_object('name',u.display_name,'program',p.name)) INTO profile
  FROM mk.users u JOIN mk.memberships m ON m.user_id=u.id AND m.org_id=l.campus_id
  LEFT JOIN mk.student_profiles s ON s.user_id=u.id AND s.campus_id=m.org_id
  LEFT JOIN mk.programs p ON p.id=s.program_id
  WHERE u.id=uid AND m.role='student' AND m.state='active' FOR SHARE OF m,u;
  IF NOT FOUND THEN RAISE EXCEPTION 'student required' USING ERRCODE='42501'; END IF;
  SELECT o.name INTO company FROM mk.organizations o JOIN mk.partnerships p ON p.company_id=o.id
    WHERE o.id=l.company_id AND p.campus_id=l.campus_id FOR SHARE OF o,p;
  PERFORM v.id FROM mk.document_versions v JOIN mk.documents d ON d.id=v.document_id
    WHERE v.owner_id=uid AND v.id=ANY(versions) ORDER BY v.id FOR SHARE OF v,d;
  IF NOT EXISTS (
    SELECT FROM mk.document_versions v JOIN mk.documents d ON d.id=v.document_id
    WHERE v.owner_id=uid AND v.id=ANY(versions) AND v.scan_state='ready' AND d.archived_at IS NULL
    HAVING count(DISTINCT d.kind)=cardinality(versions) AND bool_or(d.kind='cv')
  ) THEN RAISE EXCEPTION 'documents unavailable' USING ERRCODE='23514'; END IF;
  sent := clock_timestamp();
  IF l.published_at>sent OR l.closes_at<=sent OR NOT mk.eligible(l.campus_id,l.company_id)
    OR EXISTS (SELECT FROM mk.partnerships WHERE campus_id=l.campus_id AND company_id=l.company_id AND expires_at<=sent)
  THEN RAISE EXCEPTION 'listing unavailable' USING ERRCODE='23514'; END IF;
  INSERT INTO mk.applications(owner_id,listing_id,kind,title_snapshot,company_snapshot,status,
    submitted_at,consent_version,consent_at,shared_profile,closes_at)
    VALUES(uid,l.id,'internal',l.title,company,'submitted',sent,policy_version,sent,profile,l.closes_at)
    RETURNING id INTO receipt;
  INSERT INTO mk.attachments(application_id,document_version_id,owner_id,shared_at)
    SELECT receipt,v,uid,sent FROM unnest(versions) v;
  RETURN receipt;
END $$;

-- Moderator identity and MFA come from the trusted server, not from request JSON.
CREATE FUNCTION mk.report_queue(campus uuid)
RETURNS TABLE(id uuid,listing_id uuid,category text,details text,state text,version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT r.id,r.listing_id,r.category,r.details,r.state,r.version
  FROM mk.reports r JOIN mk.listings l ON l.id=r.listing_id
    JOIN mk.organizations o ON o.id=l.campus_id AND o.state='active'
  WHERE l.campus_id=campus AND current_setting('app.mfa',true)='true'
    AND EXISTS (SELECT FROM mk.memberships WHERE user_id=mk.actor() AND org_id=campus
      AND state='active' AND role IN ('moderator','campus_admin'))
    AND NOT EXISTS (SELECT FROM mk.memberships WHERE user_id=mk.actor()
      AND org_id=l.company_id AND state='active')
$$;

REVOKE ALL ON FUNCTION mk.actor(),mk.eligible(uuid,uuid),mk.recruits(uuid),
  mk.check_assignment(),mk.check_listing(),mk.check_attachment(),mk.record_stage(),
  mk.candidate_list(uuid),mk.advance(uuid,integer,mk.stage),
  mk.submit_internal(uuid,integer,text,boolean,uuid[]),mk.report_queue(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.actor(),mk.eligible(uuid,uuid),mk.recruits(uuid),
  mk.candidate_list(uuid),mk.advance(uuid,integer,mk.stage),
  mk.submit_internal(uuid,integer,text,boolean,uuid[]),mk.report_queue(uuid) TO mk_runtime;

CREATE POLICY campus_programs ON mk.programs FOR SELECT TO mk_runtime
  USING (mk.actor() IS NOT NULL AND campus_id IN (SELECT id FROM mk.organizations));
CREATE POLICY student_self ON mk.student_profiles FOR ALL TO mk_runtime
  USING (user_id=mk.actor()) WITH CHECK (user_id=mk.actor() AND EXISTS (
    SELECT FROM mk.memberships m WHERE m.org_id=campus_id AND m.role='student' AND m.state='active'
  ));
GRANT SELECT ON mk.programs TO mk_runtime;
GRANT SELECT (id,user_id,campus_id,program_id,semester,version),
  INSERT (user_id,campus_id,program_id,semester), UPDATE (program_id,semester)
  ON mk.student_profiles TO mk_runtime;

CREATE POLICY published ON mk.listings FOR SELECT TO mk_runtime
  USING ((state='published' AND published_at<=statement_timestamp()
    AND (channel='redirect' OR mk.eligible(campus_id,company_id))) OR mk.recruits(id));
GRANT SELECT ON mk.listings TO mk_runtime;
CREATE POLICY saved ON mk.bookmarks FOR ALL TO mk_runtime
  USING (user_id=mk.actor()) WITH CHECK (user_id=mk.actor() AND EXISTS (
    SELECT FROM mk.listings l WHERE l.id=listing_id AND l.state='published'
  ));
GRANT SELECT,INSERT (user_id,listing_id),DELETE ON mk.bookmarks TO mk_runtime;
CREATE POLICY my_applications ON mk.applications FOR SELECT TO mk_runtime USING (owner_id=mk.actor());
CREATE POLICY create_external ON mk.applications FOR INSERT TO mk_runtime
  WITH CHECK (owner_id=mk.actor() AND kind='external');
CREATE POLICY archive ON mk.applications FOR UPDATE TO mk_runtime USING (owner_id=mk.actor());
GRANT SELECT,INSERT (owner_id,kind,title_snapshot,company_snapshot,source_url,closes_at,status,submitted_at),
  UPDATE (archived_at) ON mk.applications TO mk_runtime;
CREATE POLICY history ON mk.status_events FOR SELECT TO mk_runtime
  USING (EXISTS (SELECT FROM mk.applications a WHERE a.id=application_id AND a.owner_id=mk.actor()));
GRANT SELECT (application_id,seq,from_status,to_status,origin,occurred_at) ON mk.status_events TO mk_runtime;
CREATE POLICY my_notes ON mk.notes FOR ALL TO mk_runtime
  USING (owner_id=mk.actor()) WITH CHECK (owner_id=mk.actor());
GRANT SELECT,INSERT (application_id,owner_id,body),UPDATE (body),DELETE ON mk.notes TO mk_runtime;

CREATE POLICY my_reports ON mk.reports FOR SELECT TO mk_runtime USING (reporter_id=mk.actor());
CREATE POLICY file_report ON mk.reports FOR INSERT TO mk_runtime WITH CHECK (
  reporter_id=mk.actor() AND EXISTS (SELECT FROM mk.listings l JOIN mk.memberships m ON m.org_id=l.campus_id
    WHERE l.id=listing_id AND l.state='published' AND m.role='student' AND m.state='active'));
GRANT SELECT (id,listing_id,category,state,created_at),INSERT (listing_id,reporter_id,category,details)
  ON mk.reports TO mk_runtime;
CREATE POLICY my_documents ON mk.documents FOR SELECT TO mk_runtime USING (owner_id=mk.actor());
CREATE POLICY my_versions ON mk.document_versions FOR SELECT TO mk_runtime USING (owner_id=mk.actor());
CREATE POLICY my_attachments ON mk.attachments FOR SELECT TO mk_runtime USING (owner_id=mk.actor());
GRANT SELECT ON mk.documents,mk.attachments TO mk_runtime;
GRANT SELECT (id,document_id,owner_id,revision,byte_size,media_type,scan_state,purged_at,created_at)
  ON mk.document_versions TO mk_runtime;

CREATE POLICY my_reminders ON mk.reminders FOR ALL TO mk_runtime USING (owner_id=mk.actor())
  WITH CHECK (owner_id=mk.actor() AND due_at>statement_timestamp() AND channel='in_app');
GRANT SELECT,INSERT (owner_id,application_id,listing_id,kind,due_at,zone),DELETE ON mk.reminders TO mk_runtime;
CREATE POLICY my_notifications ON mk.notifications FOR ALL TO mk_runtime USING (user_id=mk.actor());
GRANT SELECT,UPDATE (read_at) ON mk.notifications TO mk_runtime;
CREATE POLICY my_privacy ON mk.privacy_requests FOR SELECT TO mk_runtime USING (owner_id=mk.actor());
GRANT SELECT (id,kind,state,requested_at,completed_at) ON mk.privacy_requests TO mk_runtime;
-- Other tables are service-only. RLS without a policy denies runtime access.
COMMIT;
