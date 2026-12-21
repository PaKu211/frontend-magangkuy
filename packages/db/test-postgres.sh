#!/usr/bin/env bash
# Disposable local cluster. No connections to a configured database.
set -euo pipefail
cd "$(dirname "$0")"
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD
export PGHOST=127.0.0.1 PGPORT=55432 PGDATABASE=postgres PGUSER=mk_test_owner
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
pg_ctl -D "$dir/cluster" -l "$dir/log" -o "-k '' -h 127.0.0.1 -p $PGPORT" start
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
query -f rollback/003_domain.sql -f 003_domain.sql
[[ $(query -c 'SELECT count(*) FROM mk.users') == 7 ]]
echo "OK: two sessions, one submission, event, attachment and outbox row. Rollback and upgrade passed."
