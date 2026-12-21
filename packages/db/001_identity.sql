BEGIN;
CREATE SCHEMA mk;
REVOKE ALL ON SCHEMA mk FROM PUBLIC;
CREATE TABLE mk.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  locale text NOT NULL DEFAULT 'id-ID',
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','suspended','deletion_pending','erased')),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1
);
CREATE TABLE mk.identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES mk.users,
  issuer text NOT NULL,
  subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (issuer,subject)
);
CREATE INDEX identities_user ON mk.identities(user_id);
CREATE TABLE mk.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK(kind IN ('university','company')),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  UNIQUE(id,kind)
);
CREATE TABLE mk.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES mk.users,
  org_id uuid NOT NULL,
  org_kind text NOT NULL,
  role text NOT NULL CHECK(role IN ('student','recruiter','moderator','campus_admin')),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','revoked')),
  approved_by uuid REFERENCES mk.users CHECK(approved_by <> user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  UNIQUE(user_id,org_id,role),
  FOREIGN KEY (org_id,org_kind) REFERENCES mk.organizations(id,kind),
  CHECK ((org_kind='company')=(role='recruiter'))
);
-- Provision mk_runtime separately as a non-owner role with no BYPASSRLS.
GRANT USAGE ON SCHEMA mk TO mk_runtime;
GRANT SELECT ON mk.users,mk.memberships,mk.organizations TO mk_runtime;
ALTER TABLE mk.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk.identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY self ON mk.users FOR SELECT TO mk_runtime
 USING (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active');
CREATE POLICY own_membership ON mk.memberships FOR SELECT TO mk_runtime
 USING (user_id IN (SELECT id FROM mk.users) AND state='active');
CREATE POLICY associated_org ON mk.organizations FOR SELECT TO mk_runtime
 USING (id IN (SELECT org_id FROM mk.memberships) AND state='active');
COMMIT;
