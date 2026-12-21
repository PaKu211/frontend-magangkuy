-- Staging only. Public projection of a bounded synthetic seed, no input or dynamic SQL.
BEGIN;
ALTER ROLE mk_catalog_demo NOLOGIN PASSWORD NULL;
CREATE FUNCTION public.magangkuy_demo_catalog() RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT coalesce(json_agg(d),'[]'::json) FROM (
 SELECT v.id,v.version,v.title,v.company,v.description,v.requirements,v.benefits,v.mode,v.city,
 v.duration_weeks AS "durationWeeks",v.pay_type AS "payType",v.pay_min::text AS "payMin",
 v.pay_max::text AS "payMax",v.pay_period AS "payPeriod",v.channel,v.published_at AS "publishedAt",
 v.closes_at AS "closesAt",v.expired,v.field,v.skills,NULL::text AS apply_url,
 to_char(statement_timestamp() AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD') AS as_of
 FROM mk.published_catalog v JOIN mk.listings l ON l.id=v.id
 JOIN mk.organizations o ON o.id=l.company_id AND o.slug='demo-karsa'
 JOIN mk.organizations u ON u.id=l.campus_id AND u.slug='demo-campus'
 WHERE v.channel='internal' ORDER BY v.published_at DESC,v.id LIMIT 24
 ) d
$$;
REVOKE ALL ON FUNCTION public.magangkuy_demo_catalog() FROM PUBLIC,authenticated,service_role,anon;
GRANT EXECUTE ON FUNCTION public.magangkuy_demo_catalog() TO anon;
NOTIFY pgrst,'reload schema';
COMMIT;
