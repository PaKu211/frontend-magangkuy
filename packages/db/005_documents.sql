BEGIN;
-- Old rows remain intact. A legacy ready version needs a verified digest before download.
ALTER TABLE mk.document_versions ADD COLUMN content_digest bytea
  CHECK (octet_length(content_digest)=32);
CREATE INDEX version_owner ON mk.document_versions(owner_id,created_at DESC);
CREATE TABLE mk.download_grants (
  token_digest bytea PRIMARY KEY CHECK (octet_length(token_digest)=32),
  owner_id uuid NOT NULL,
  version_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  FOREIGN KEY (version_id,owner_id) REFERENCES mk.document_versions(id,owner_id),
  CHECK (expires_at>created_at AND expires_at<=created_at+interval '60 seconds')
);
CREATE INDEX grant_expiry ON mk.download_grants(expires_at);
ALTER TABLE mk.download_grants ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION mk.file_metadata(target uuid)
RETURNS TABLE(id uuid, "documentId" uuid, owner uuid, kind text, revision integer,
  size integer, state text, created timestamptz, "objectKey" text, digest text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT v.id,d.id,v.owner_id,d.kind,v.revision,v.byte_size,v.scan_state,v.created_at,
    v.object_key,encode(v.content_digest,'hex')
  FROM mk.document_versions v JOIN mk.documents d ON d.id=v.document_id
  WHERE v.owner_id=mk.actor() AND d.archived_at IS NULL AND v.scan_state<>'purged'
    AND (target IS NULL OR v.id=target)
  ORDER BY v.created_at DESC,v.id
$$;

CREATE FUNCTION mk.reserve_document(parent uuid, category text, bytes integer, request_key text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); fingerprint bytea; saved mk.request_keys;
  doc uuid:=parent; result uuid; rev integer;
BEGIN
  IF uid IS NULL OR category NOT IN ('cv','letter','transcript','portfolio')
    OR bytes NOT BETWEEN 1 AND 5242880 OR request_key !~ '^[-a-zA-Z0-9_]{16,100}$'
  THEN RAISE EXCEPTION 'invalid upload' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('documents:'||uid::text,0));
  fingerprint:=sha256(convert_to(jsonb_build_array(parent,category,bytes)::text,'UTF8'));
  SELECT * INTO saved FROM mk.request_keys WHERE actor_id=uid AND operation='document:reserve'
    AND key=request_key;
  IF FOUND THEN
    IF saved.body_digest<>fingerprint THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
    RETURN saved.result_id;
  END IF;
  IF doc IS NOT NULL THEN
    PERFORM FROM mk.documents d WHERE d.id=doc AND d.owner_id=uid AND d.kind=category
      AND d.archived_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;
  ELSE
    INSERT INTO mk.documents(owner_id,kind,label) VALUES(uid,category,category) RETURNING id INTO doc;
  END IF;
  SELECT coalesce(max(revision),0)+1 INTO rev FROM mk.document_versions WHERE document_id=doc;
  INSERT INTO mk.document_versions(document_id,owner_id,revision,object_key,byte_size,media_type)
    VALUES(doc,uid,rev,'private/'||gen_random_uuid()::text,bytes,'application/pdf') RETURNING id INTO result;
  INSERT INTO mk.request_keys(actor_id,operation,key,body_digest,result_id)
    VALUES(uid,'document:reserve',request_key,fingerprint,result);
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
    VALUES(uid,'document.reserve','document_version',result,'quarantine',gen_random_uuid());
  RETURN result;
END $$;

CREATE FUNCTION mk.finish_document(target uuid, object_name text, outcome text, digest_hex text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor();
BEGIN
  IF outcome NOT IN ('ready','blocked') OR digest_hex IS NULL THEN RETURN false; END IF;
  UPDATE mk.document_versions SET scan_state=outcome,content_digest=decode(digest_hex,'hex')
    WHERE id=target AND owner_id=uid AND object_key=object_name AND scan_state='quarantine';
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
    VALUES(uid,'document.scan','document_version',target,outcome,gen_random_uuid());
  RETURN true;
END $$;

CREATE FUNCTION mk.issue_download(target uuid, token uuid, until_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor();
BEGIN
  PERFORM FROM mk.document_versions WHERE id=target AND owner_id=uid AND scan_state='ready'
    AND content_digest IS NOT NULL FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM mk.download_grants WHERE owner_id=uid AND expires_at<=clock_timestamp();
  INSERT INTO mk.download_grants(token_digest,owner_id,version_id,expires_at)
    VALUES(sha256(uuid_send(token)),uid,target,least(until_at,clock_timestamp()+interval '60 seconds'));
  RETURN true;
END $$;

CREATE FUNCTION mk.redeem_download(token uuid)
RETURNS TABLE("versionId" uuid,owner uuid,expires timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE ticket mk.download_grants;
BEGIN
  DELETE FROM mk.download_grants g WHERE g.token_digest=sha256(uuid_send(token))
    AND g.owner_id=mk.actor() AND g.expires_at>clock_timestamp() RETURNING * INTO ticket;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
    VALUES(ticket.owner_id,'document.redeem','document_version',ticket.version_id,'consumed',gen_random_uuid());
  RETURN QUERY SELECT ticket.version_id,ticket.owner_id,ticket.expires_at;
END $$;

-- Revoke first. An interrupted object deletion may be retried by the same owner.
CREATE FUNCTION mk.retire_document(target uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=mk.actor(); v mk.document_versions;
BEGIN
  SELECT * INTO v FROM mk.document_versions WHERE id=target AND owner_id=uid FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v.scan_state='purged' THEN RETURN v.object_key; END IF;
  IF EXISTS(SELECT FROM mk.attachments WHERE document_version_id=target)
  THEN RAISE EXCEPTION 'version pinned' USING ERRCODE='23503'; END IF;
  UPDATE mk.document_versions SET scan_state='purged',purged_at=clock_timestamp() WHERE id=target;
  DELETE FROM mk.download_grants WHERE version_id=target;
  INSERT INTO mk.audit_events(actor_id,action,target_type,target_id,result,trace_id)
    VALUES(uid,'document.retire','document_version',target,'purged',gen_random_uuid());
  RETURN v.object_key;
END $$;

CREATE FUNCTION mk.lock_upload(target uuid, bytes integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result uuid;
BEGIN
  SELECT id INTO result FROM mk.document_versions
    WHERE id=target AND owner_id=mk.actor() AND scan_state='quarantine'
      AND byte_size=bytes AND created_at>clock_timestamp()-interval '15 minutes'
    FOR UPDATE;
  RETURN result;
END $$;

REVOKE ALL ON FUNCTION mk.file_metadata(uuid),mk.reserve_document(uuid,text,integer,text),
  mk.finish_document(uuid,text,text,text),mk.issue_download(uuid,uuid,timestamptz),
  mk.lock_upload(uuid,integer),mk.redeem_download(uuid),mk.retire_document(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.file_metadata(uuid),mk.reserve_document(uuid,text,integer,text),
  mk.finish_document(uuid,text,text,text),mk.issue_download(uuid,uuid,timestamptz),
  mk.lock_upload(uuid,integer),mk.redeem_download(uuid),mk.retire_document(uuid) TO mk_runtime;
COMMIT;
