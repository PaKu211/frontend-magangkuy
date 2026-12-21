BEGIN;
SELECT id AS student FROM mk.users WHERE display_name='A' \gset
SELECT set_config('app.user_id',:'student',true);
SELECT mk.reserve_document(NULL,'cv',10,'maintenance-check') AS expired \gset
UPDATE mk.document_versions SET created_at=now()-interval '23 hours' WHERE id=:'expired';
-- Even old ready, blocked and untracked legacy keys must survive.
SELECT mk.reserve_document(NULL,'cv',10,'maintenance-ready') AS ready \gset
SELECT mk.reserve_document(NULL,'cv',10,'maintenance-blocked') AS blocked \gset
SELECT mk.reserve_document(NULL,'cv',10,'maintenance-legacy') AS legacy \gset
UPDATE mk.document_versions SET created_at=now()-interval '2 days',
  scan_state=CASE WHEN id=:'ready' THEN 'ready' WHEN id=:'blocked' THEN 'blocked' ELSE 'quarantine' END,
  object_key=CASE WHEN id=:'legacy' THEN 'legacy-no-prefix' ELSE object_key END
  WHERE id IN (:'ready',:'blocked',:'legacy');
SET LOCAL ROLE mk_runtime;
DO $$
BEGIN
  IF has_function_privilege(current_user,'mk.claim_document_cleanup()','EXECUTE')
    OR has_table_privilege(current_user,'mk.document_limits','SELECT')
    THEN RAISE EXCEPTION 'unsafe grants'; END IF;
  FOR i IN 1..60 LOOP
    IF mk.document_budget(repeat('a',64))<>0 THEN RAISE EXCEPTION 'early denial'; END IF;
  END LOOP;
  IF mk.document_budget(repeat('b',64))<1 THEN RAISE EXCEPTION 'missing account limit'; END IF;
END $$;
RESET ROLE;
UPDATE mk.document_limits SET resets_at=now()-interval '1 second' WHERE scope='account';
UPDATE mk.document_limits SET hits=600 WHERE scope='source';
DO $$
BEGIN
  IF mk.document_budget(repeat('a',64))<1 OR mk.document_budget(repeat('b',64))<>0
    THEN RAISE EXCEPTION 'missing source limit or reset'; END IF;
END $$;
SET LOCAL ROLE mk_document_maintenance;
DO $$
BEGIN
  IF has_table_privilege(current_user,'mk.document_versions','SELECT') OR
     (SELECT count(*) FROM mk.claim_document_cleanup())<>1
    THEN RAISE EXCEPTION 'invalid cleanup scope'; END IF;
  IF EXISTS(SELECT FROM mk.claim_document_cleanup()) THEN RAISE EXCEPTION 'duplicate lease'; END IF;
END $$;
RESET ROLE;
UPDATE mk.document_cleanup SET retry_at=now()-interval '1 second';
DO $$
DECLARE item uuid;
BEGIN
  SELECT target INTO STRICT item FROM mk.claim_document_cleanup();
  IF NOT EXISTS (SELECT FROM mk.document_versions WHERE id=item AND scan_state='purged')
    THEN RAISE EXCEPTION 'missing revocation'; END IF;
  PERFORM mk.complete_document_cleanup(item);
  IF EXISTS(SELECT FROM mk.claim_document_cleanup()) THEN RAISE EXCEPTION 'duplicate deletion'; END IF;
END $$;
ROLLBACK;
