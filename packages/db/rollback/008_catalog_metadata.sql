BEGIN; DROP VIEW mk.published_catalog;
-- The view owner can resolve company names. Never expose organization rows or private assignments.
CREATE VIEW mk.published_catalog WITH (security_barrier=true) AS
SELECT l.id, l.version, l.title, o.name AS company, l.description, l.requirements,
       l.benefits, l.mode, l.city, l.duration_weeks, l.pay_type, l.pay_min, l.pay_max,
       l.pay_period, l.channel, l.published_at, l.closes_at, l.source_zone, l."precision",
       l.closes_at IS NOT NULL AND l.closes_at <= statement_timestamp() AS expired
FROM mk.listings l JOIN mk.organizations o ON o.id=l.company_id
WHERE l.state='published' AND l.published_at<=statement_timestamp()
  AND mk.eligible(l.campus_id,l.company_id);
REVOKE ALL ON mk.published_catalog FROM PUBLIC;
GRANT SELECT ON mk.published_catalog TO mk_runtime;
COMMIT;
