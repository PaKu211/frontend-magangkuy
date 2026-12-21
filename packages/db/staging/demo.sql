-- Synthetic staging data only. Unique slugs prevent repeated seeding.
BEGIN;
DO $$
DECLARE campus uuid; partner uuid; reviewer uuid;
BEGIN
 INSERT INTO mk.users(display_name) VALUES('Moderator Demo') RETURNING id INTO reviewer;
 INSERT INTO mk.organizations(kind,name,slug,state) VALUES('university','Kampus Contoh','demo-campus','active') RETURNING id INTO campus;
 INSERT INTO mk.organizations(kind,name,slug,state) VALUES('company','Studio Karsa Demo','demo-karsa','active') RETURNING id INTO partner;
 INSERT INTO mk.memberships(user_id,org_id,org_kind,role,state) VALUES(reviewer,campus,'university','campus_admin','active');
 INSERT INTO mk.partnerships(campus_id,company_id,state,reviewed_by,reviewed_at,reason)
 VALUES(campus,partner,'verified',reviewer,now(),'Simulasi institusi');
 INSERT INTO mk.listings(campus_id,company_id,title,description,requirements,mode,city,duration_weeks,channel,state,published_at,closes_at,field,skills,pay_type,pay_min,pay_max,pay_period)
 SELECT campus,partner,
 (ARRAY['Analis Data','Pengembang Web','Desainer Produk','Analis Keamanan','Penulis Konten','Penguji Perangkat Lunak'])[(i%6)+1] || ' · Tim ' || (i/6+1),
 'Simulasi seleksi. Kerjakan studi kasus tim menggunakan data contoh dan presentasikan hasilnya.',
 'Siapkan portofolio contoh. Jangan kirim CV asli.',
 (ARRAY['remote','hybrid','onsite'])[((i+i/6)%3)+1],
 (ARRAY['Tangerang Selatan','Bandung','Jakarta','Surabaya'])[(i%4)+1],12+(i%3)*4,
 'internal',CASE WHEN i=24 THEN 'draft' ELSE 'published' END,now()-(i+1)*interval '1 day',
 now()+(i-1)*interval '1 day',
 (ARRAY['Data','Teknologi','Desain','Keamanan','Komunikasi','Teknologi'])[(i%6)+1],
 CASE i%6 WHEN 0 THEN ARRAY['SQL','Python'] WHEN 1 THEN ARRAY['React','TypeScript'] WHEN 2 THEN ARRAY['Figma'] WHEN 3 THEN ARRAY['Linux'] WHEN 4 THEN ARRAY['Copywriting'] ELSE ARRAY['Playwright'] END,
 'paid',1500000+50000*i,2000000+50000*i,'month'
 FROM generate_series(0,24) i;
END $$;
COMMIT;
