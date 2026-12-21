BEGIN;
ALTER TABLE mk.listings ADD COLUMN IF NOT EXISTS field text CHECK (length(btrim(field)) BETWEEN 1 AND 100),
 ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}' CHECK(cardinality(skills)<=32 AND array_position(skills,NULL) IS NULL);
CREATE OR REPLACE VIEW mk.published_catalog WITH (security_barrier=true) AS
SELECT l.id, l.version, l.title, o.name AS company, l.description, l.requirements,
 l.benefits,l.mode,l.city,l.duration_weeks,l.pay_type,l.pay_min,l.pay_max,l.pay_period,
 l.channel,l.published_at,l.closes_at,l.source_zone,l."precision",
 l.closes_at IS NOT NULL AND l.closes_at<=statement_timestamp() AS expired,
 l.field,l.skills,CASE WHEN l.channel='redirect' THEN l.source_url END AS apply_url
FROM mk.listings l JOIN mk.organizations o ON o.id=l.company_id
WHERE l.state='published' AND l.published_at<=statement_timestamp()
 AND mk.eligible(l.campus_id,l.company_id);
COMMIT;
