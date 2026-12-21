-- Synthetic data only, loaded by the migration owner in a disposable database.
INSERT INTO mk.organizations(kind,name,slug,state) VALUES
 ('university','Campus A','a','active'),('university','Campus B','b','active'),
 ('company','Partner X','x','active'),('company','Partner Y','y','active');
INSERT INTO mk.users(display_name) VALUES ('B'),('C'),('Recruiter'),('Revoked'),('Moderator'),('Other');
INSERT INTO mk.memberships(user_id,org_id,org_kind,role,state)
SELECT u.id,o.id,o.kind,f.role,'active' FROM (VALUES
  ('A','a','student'),('B','a','student'),('C','b','student'),
  ('Recruiter','x','recruiter'),('Revoked','x','recruiter'),
  ('Moderator','a','moderator'),('Other','b','campus_admin')
) f(person,org,role) JOIN mk.users u ON u.display_name=f.person JOIN mk.organizations o ON o.slug=f.org;
INSERT INTO mk.programs(campus_id,code,name)
  SELECT id,slug,'Program '||slug FROM mk.organizations WHERE kind='university';
INSERT INTO mk.partnerships(campus_id,company_id,state,reviewed_by,reviewed_at,reason)
  SELECT c.id,o.id,'verified',u.id,now(),'Synthetic' FROM mk.organizations c
    JOIN mk.organizations o ON (c.slug,o.slug) IN (('a','x'),('b','y'))
    JOIN mk.users u ON u.display_name=CASE c.slug WHEN 'a' THEN 'Moderator' ELSE 'Other' END;
INSERT INTO mk.listings(campus_id,company_id,title,description,requirements,mode,channel,state,published_at,closes_at)
  SELECT p.campus_id,p.company_id,t,'Test','Test','hybrid','internal',s,now()-interval '1 day',
    CASE WHEN t='expired' THEN now()-interval '1 minute' ELSE now()+interval '1 day' END
  FROM (VALUES ('a','open','published'),('a','expired','published'),('a','closed','closed'),
    ('a','draft','draft'),('b','other','published')) f(slug,t,s)
  JOIN mk.organizations o ON o.slug=f.slug JOIN mk.partnerships p ON p.campus_id=o.id;
INSERT INTO mk.assignments(listing_id,membership_id,revoked_at)
  SELECT l.id,m.id,CASE WHEN u.display_name='Revoked' THEN now() END FROM mk.listings l
    JOIN mk.memberships m ON m.org_id=l.company_id JOIN mk.users u ON u.id=m.user_id
    WHERE l.title='open';
INSERT INTO mk.documents(owner_id,kind,label)
  SELECT id,'cv',display_name FROM mk.users WHERE display_name IN ('A','B','C');
INSERT INTO mk.document_versions(document_id,owner_id,revision,object_key,byte_size,media_type,scan_state)
  SELECT d.id,d.owner_id,r,'private-'||d.label||r,5242880,'application/pdf',
    CASE WHEN r=1 THEN 'ready' ELSE 'quarantine' END
  FROM mk.documents d CROSS JOIN generate_series(1,2) r;
