-- Audit baca-saja. Jalankan sebagai pengelola; jangan menaikkan hak aplikasi.
-- Hasil berisi metadata dan hitungan, tanpa nama mahasiswa, isi dokumen atau rahasia.
-- Tidak menggantikan uji permintaan dengan dua akun dan role runtime.
SELECT jsonb_build_object(
  'tables', (
    SELECT jsonb_agg(jsonb_build_object(
      'table', c.relname, 'rls', c.relrowsecurity,
      'force_rls', c.relforcerowsecurity, 'owner', pg_get_userbyid(c.relowner)
    ) ORDER BY c.relname)
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='mk' AND c.relkind='r'
  ),
  'roles', (
    SELECT jsonb_agg(jsonb_build_object(
      'role', rolname, 'login', rolcanlogin, 'superuser', rolsuper, 'bypass_rls', rolbypassrls
    ) ORDER BY rolname)
    FROM pg_roles WHERE rolname LIKE 'mk_%'
  ),
  'role_memberships', (
    SELECT jsonb_agg(jsonb_build_object(
      'member', member.rolname, 'granted_role', parent.rolname, 'admin', m.admin_option
    ))
    FROM pg_auth_members m
    JOIN pg_roles member ON member.oid=m.member
    JOIN pg_roles parent ON parent.oid=m.roleid
    WHERE member.rolname LIKE 'mk_%'
  ),
  'anon_schema_access', has_schema_privilege('anon','mk','USAGE'),
  'authenticated_schema_access', has_schema_privilege('authenticated','mk','USAGE'),
  'unvalidated_constraints', (
    SELECT count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace
    WHERE n.nspname='mk' AND NOT c.convalidated
  ),
  'definer_functions_without_search_path', (
    SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='mk' AND p.prosecdef
      AND NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%')
  ),
  'buckets', (
    SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'public', public, 'max_bytes', file_size_limit, 'mime_types', allowed_mime_types
    )) FROM storage.buckets
  ),
  'stored_objects', (SELECT count(*) FROM storage.objects)
) AS database_audit;
