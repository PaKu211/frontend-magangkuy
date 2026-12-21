BEGIN;
ALTER POLICY self ON mk.users USING (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active');
ALTER POLICY edit_self ON mk.users
 USING (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active')
 WITH CHECK (id=nullif(current_setting('app.user_id',true),'')::uuid AND state='active');
COMMIT;
