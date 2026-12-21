BEGIN;
-- Owned by the dedicated migration role, never the application login.
CREATE FUNCTION mk.resolve_identity(provider text, external_id text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE uid uuid;
BEGIN
  IF provider IS NULL OR external_id IS NULL OR length(provider) NOT BETWEEN 1 AND 512
     OR external_id !~ '^user_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'invalid identity';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(provider || ':' || external_id,0));
  SELECT user_id INTO uid FROM mk.identities WHERE issuer=provider AND subject=external_id;
  IF uid IS NULL THEN
    INSERT INTO mk.users(display_name) VALUES ('Mahasiswa') RETURNING id INTO uid;
    INSERT INTO mk.identities(user_id,issuer,subject) VALUES(uid,provider,external_id);
  END IF;
  RETURN uid;
END $$;
REVOKE ALL ON FUNCTION mk.resolve_identity(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.resolve_identity(text,text) TO mk_runtime;
GRANT UPDATE(display_name,timezone) ON mk.users TO mk_runtime;
CREATE POLICY edit_self ON mk.users FOR UPDATE TO mk_runtime
 USING (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active')
 WITH CHECK (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active');
CREATE FUNCTION mk.bump_profile() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 NEW.version := OLD.version+1;
 NEW.updated_at := now();
 RETURN NEW;
END $$;
CREATE TRIGGER bump_profile BEFORE UPDATE ON mk.users FOR EACH ROW EXECUTE FUNCTION mk.bump_profile();
COMMIT;
