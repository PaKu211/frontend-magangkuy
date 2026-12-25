#!/usr/bin/env bash
# Disposable local cluster. No connections to a configured database.
set -euo pipefail
cd "$(dirname "$0")"
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD
export PGHOST=127.0.0.1 PGDATABASE=postgres PGUSER=mk_test_owner
# Each disposable test cluster gets its own loopback port. Never inherit a live PGPORT.
PGPORT=$(python3 - <<'PORT'
import socket
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    print(s.getsockname()[1])
PORT
)
export PGPORT
umask 077
dir=$(mktemp -d)
cleanup() {
  if [[ -f "$dir/cluster/postmaster.pid" ]]; then
    pg_ctl -D "$dir/cluster" -m immediate stop >/dev/null || return
  fi
  rm -rf -- "$dir"
}
trap cleanup EXIT
export PGPASSFILE="$dir/.pgpass"
openssl rand -hex 32 > "$dir/pass"
printf '%s:%s:*:%s:%s\n' "$PGHOST" "$PGPORT" "$PGUSER" "$(cat "$dir/pass")" > "$PGPASSFILE"
initdb -D "$dir/cluster" -U "$PGUSER" -A scram-sha-256 --pwfile="$dir/pass" --no-locale -E UTF8 >/dev/null
# The proxy must negotiate TLS; a plaintext connection must never make the test pass.
sed -i '1i hostnossl all mk_test_api 127.0.0.1/32 reject' "$dir/cluster/pg_hba.conf"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  -keyout "$dir/cluster/server.key" -out "$dir/cluster/server.crt" 2>/dev/null
pg_ctl -D "$dir/cluster" -l "$dir/log" -o "-k '' -h 127.0.0.1 -p $PGPORT -c ssl=on" start || {
  tail -30 "$dir/log" >&2
  exit 1
}
query() { psql -X -w -Atq -v ON_ERROR_STOP=1 "$@"; }
query -c 'CREATE ROLE mk_runtime NOLOGIN NOBYPASSRLS' -f 001_identity.sql -f 002_profile.sql \
  -c "INSERT INTO mk.users(display_name) VALUES ('A')" -f 003_domain.sql -f fixtures/domain.sql
query -c "EXPLAIN ANALYZE SELECT id FROM mk.listings WHERE state='published' ORDER BY published_at DESC,id DESC LIMIT 20"
cat > "$dir/apply.sql" <<'SQL'
BEGIN;
SELECT id AS student FROM mk.users WHERE display_name='A' \gset
SELECT id AS listing FROM mk.listings WHERE title='open' \gset
SELECT id AS cv FROM mk.document_versions WHERE object_key='private-A1' \gset
SET LOCAL ROLE mk_runtime;
SELECT set_config('app.user_id',:'student',true);
SELECT mk.submit_internal(:'listing',1,'test-v1',true,ARRAY[:'cv'::uuid]);
SQL
# Keep the first transaction open until the duplicate is waiting for the listing lock.
query -f "$dir/apply.sql" -c "RESET ROLE" -c "
DO \$\$
BEGIN
  FOR i IN 1..200 LOOP
    PERFORM pg_stat_clear_snapshot();
    EXIT WHEN EXISTS (SELECT FROM pg_stat_activity WHERE application_name='mk_second' AND wait_event_type='Lock');
    IF i=200 THEN RAISE EXCEPTION 'second writer did not block'; END IF;
    PERFORM pg_sleep(0.05);
  END LOOP;
END \$\$;" -c 'COMMIT' > "$dir/first" &
first=$!
for i in {1..100}; do
  if [[ -s "$dir/first" ]] && [[ $(wc -l < "$dir/first") -ge 2 ]]; then break; fi
  sleep 0.05
done
if PGAPPNAME=mk_second query -f "$dir/apply.sql" -c COMMIT > "$dir/second" 2>"$dir/conflict"; then
  echo "Duplicate submission succeeded" >&2
  exit 1
fi
wait "$first"
grep -q 'one_submission' "$dir/conflict" || { cat "$dir/conflict" >&2; exit 1; }
[[ $(query -c 'SELECT (SELECT count(*) FROM mk.applications),(SELECT count(*) FROM mk.status_events),(SELECT count(*) FROM mk.attachments),(SELECT count(*) FROM mk.outbox)') = '1|1|1|1' ]]
query -f 004_personal.sql
query -f 005_documents.sql
query -c 'CREATE ROLE mk_document_maintenance NOLOGIN NOBYPASSRLS' -f 006_document_maintenance.sql
query -f fixtures/document_maintenance.sql
query -f 007_catalog.sql
query -f 008_catalog_metadata.sql
query -f 009_recruiters.sql
query -f 010_catalog_search.sql
query -f 011_portals.sql
query -f 012_identity_plan.sql
query -f 013_internal_requests.sql
query -f 014_campus_publishing.sql -f 015_reminders.sql -f 016_privacy.sql -f 017_report_resolution.sql -f 018_announcement_changes.sql -f 019_partner_drafts.sql
query <<'SQL'
BEGIN;
SELECT id AS student FROM mk.users WHERE display_name='A' \gset
SET LOCAL ROLE mk_runtime;
SELECT set_config('app.user_id',:'student',true);
DO $$
BEGIN
  PERFORM mk.retire_document(id) FROM mk.file_metadata(NULL) WHERE "objectKey"='private-A1';
  RAISE EXCEPTION 'attached version was not protected';
EXCEPTION WHEN foreign_key_violation THEN NULL;
END $$;
ROLLBACK;
SQL
MK_TEST_PASSWORD=$(openssl rand -hex 24)
export MK_TEST_PASSWORD
query <<'SQL'
\getenv password MK_TEST_PASSWORD
CREATE ROLE mk_test_api LOGIN PASSWORD :'password' IN ROLE mk_runtime;
CREATE ROLE mk_test_cleanup LOGIN PASSWORD :'password' IN ROLE mk_document_maintenance;
SQL
MK_TEST_LISTING=$(query -c "select id from mk.listings where title='open'")
MK_TEST_DRAFT=$(query -c "select id from mk.listings where title='draft'")
export MK_TEST_LISTING MK_TEST_DRAFT
if [[ ${1:-} == --clerk-local ]]; then
  # Never attach development logins to the synthetic privileged identities below.
  [[ ${VITE_CLERK_PUBLISHABLE_KEY:-} =~ ^pk_test_[[:alnum:]_-]+={0,2}$ ]] || { echo 'Clerk development key required' >&2; exit 1; }
  CLERK_ISSUER=$(node -e '
    const host=Buffer.from(process.env.VITE_CLERK_PUBLISHABLE_KEY.slice(8),"base64").toString().replace(/\$$/,"");
    if(!/^[a-z0-9-]+\.clerk\.accounts\.dev$/.test(host))process.exit(1);
    console.log("https://"+host)')
  export CLERK_ISSUER APP_ORIGIN=http://127.0.0.1:3000
  export DATABASE_URL="postgres://mk_test_api:$MK_TEST_PASSWORD@127.0.0.1:$PGPORT/postgres"
  export NODE_EXTRA_CA_CERTS="$dir/cluster/server.crt"
  export AUTH_ENABLED=true PERSONAL_ENABLED=true CATALOG_ENABLED=true VITE_PERSONAL_WORKSPACE_ENABLED=true
  export CAMPUS_ENABLED=false PARTNER_ENABLED=false IMPORT_ENABLED=false VITE_SENTRY_SAMPLE_RATE=0
  unset MK_TEST_PASSWORD PGPASSFILE PGUSER PGDATABASE PGHOST PGPORT
  cd ../..
  pnpm dev
  exit 0
fi
query -c "update mk.memberships set role='campus_admin' where role='moderator';
insert into mk.identities(user_id,issuer,subject) select id,'https://identity.example.org','user_Admin' from mk.users where display_name='Moderator';
insert into mk.identities(user_id,issuer,subject) select id,'https://identity.example.org','user_Staff' from mk.users where display_name='Revoked';
insert into mk.identities(user_id,issuer,subject) select id,'https://identity.example.org','user_Owner' from mk.users where display_name='A'"
MK_TEST_CAMPUS=$(query -c "select campus_id from mk.listings where title='open'")
MK_TEST_MEMBER=$(query -c "select m.id from mk.memberships m join mk.users u on m.user_id=u.id where u.display_name='Revoked'")
MK_TEST_VERSION=$(query -c "select version from mk.listings where title='open'")
export MK_TEST_CAMPUS MK_TEST_MEMBER MK_TEST_VERSION
query -c "insert into mk.identities(user_id,issuer,subject) select id,'https://identity.example.org','user_Applicant' from mk.users where display_name='C';
insert into mk.identities(user_id,issuer,subject) select id,'https://identity.example.org','user_Interviewer' from mk.users where display_name='Recruiter';
insert into mk.memberships(user_id,org_id,org_kind,role,state) select u.id,o.id,'company','recruiter','active' from mk.users u cross join mk.organizations o where u.display_name='Recruiter' and o.slug='y';
insert into mk.assignments(listing_id,membership_id) select l.id,m.id from mk.listings l join mk.memberships m on m.org_id=l.company_id where l.title='other' and m.role='recruiter'"
MK_TEST_OTHER=$(query -c "select id from mk.listings where title='other'")
MK_TEST_CV=$(query -c "select id from mk.document_versions where object_key='private-C1'")
export MK_TEST_OTHER MK_TEST_CV
(
  cd ../..
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=other" \
    -keyout "$dir/other.key" -out "$dir/other.crt" 2>/dev/null
  export MK_TEST_OTHER_CA="$dir/other.crt"
  mkdir "$dir/assets"
  WRANGLER_SEND_METRICS=false pnpm exec wrangler deploy apps/api/src/accounts.ts --dry-run --assets "$dir/assets" --outdir "$dir/bundle" >/dev/null
  export MK_WORKER_BUNDLE="$dir/bundle/accounts.js" NODE_EXTRA_CA_CERTS="$dir/cluster/server.crt"
  # Worker writes must not alter the fixtures for the native API suite.
  createdb -T postgres mk_worker
  npm exec -- vitest run apps/api/src/worker-pg.test.ts --maxWorkers=1
  npm exec -- vitest run apps/api/src/session-pg.test.ts tests/personal-pg.test.ts tests/documents-pg.test.ts --maxWorkers=1
)
query -c 'SELECT id FROM mk.users ORDER BY id' > "$dir/users-before"
[[ $(wc -l < "$dir/users-before") == 12 ]]
# Restore a consistent snapshot into an independent database before rollback.
pg_dump -Fc --file="$dir/snapshot" postgres
createdb mk_recovery
pg_restore --exit-on-error -d mk_recovery "$dir/snapshot"
manifest="SELECT id,owner_id,scan_state,byte_size,encode(content_digest,'hex') FROM mk.document_versions ORDER BY id"
query -c "$manifest" > "$dir/source"
query -d mk_recovery -c "$manifest" > "$dir/restored"
test -s "$dir/source" && cmp "$dir/source" "$dir/restored"
echo "Restored document manifest verified"
query -d mk_recovery -f staging/demo.sql -f staging/014_demo_briefs.sql
[[ $(query -d mk_recovery -c "SELECT count(DISTINCT description) FROM mk.published_catalog WHERE company='Studio Karsa Demo'") = 24 ]]
sed "s/undo constant boolean := false/undo constant boolean := true/" staging/014_demo_briefs.sql | query -d mk_recovery
[[ $(query -d mk_recovery -c "SELECT count(*) FROM mk.published_catalog WHERE company='Studio Karsa Demo' AND benefits IS NULL AND title LIKE '% · Tim %'") = 24 ]]
query -f rollback/019_partner_drafts.sql -f 019_partner_drafts.sql -f rollback/019_partner_drafts.sql
query -f rollback/018_announcement_changes.sql -f 018_announcement_changes.sql -f rollback/018_announcement_changes.sql
query -f rollback/017_report_resolution.sql -f 017_report_resolution.sql -f rollback/017_report_resolution.sql
query -f rollback/016_privacy.sql -f 016_privacy.sql -f rollback/016_privacy.sql
query -f rollback/015_reminders.sql -f 015_reminders.sql -f rollback/015_reminders.sql
query -f rollback/014_campus_publishing.sql -f 014_campus_publishing.sql -f rollback/014_campus_publishing.sql
query -f rollback/013_internal_requests.sql -f 013_internal_requests.sql -f rollback/013_internal_requests.sql
query -f rollback/012_identity_plan.sql -f 012_identity_plan.sql -f rollback/012_identity_plan.sql
query -f rollback/011_portals.sql -f 011_portals.sql -f rollback/011_portals.sql
query -f rollback/010_catalog_search.sql -f 010_catalog_search.sql -f rollback/010_catalog_search.sql
query -f rollback/009_recruiters.sql -f 009_recruiters.sql -f rollback/009_recruiters.sql
query -f rollback/008_catalog_metadata.sql -f 008_catalog_metadata.sql -f rollback/008_catalog_metadata.sql
query -f rollback/007_catalog.sql -f 007_catalog.sql -f rollback/007_catalog.sql
query -f rollback/006_document_maintenance.sql -f 006_document_maintenance.sql -f rollback/006_document_maintenance.sql
query -f rollback/005_documents.sql
[[ $(query -c "select count(*) from mk.document_versions where object_key='private-A1' and scan_state='ready'") == 1 ]]
query -f 005_documents.sql -f rollback/005_documents.sql
query -f rollback/004_personal.sql -f 004_personal.sql
[[ $(query -c "select count(*) from mk.applications where kind='external'") -gt 0 ]]
echo "OK: personal API rollback and upgrade preserved applications."
query -f rollback/004_personal.sql
query -f rollback/003_domain.sql -f 003_domain.sql
query -c 'SELECT id FROM mk.users ORDER BY id' > "$dir/users-after"
cmp "$dir/users-before" "$dir/users-after"
echo "OK: two sessions, one submission, event, attachment and outbox row. Rollback and upgrade passed."
