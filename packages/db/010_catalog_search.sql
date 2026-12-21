BEGIN;
-- Return only the matching page of identifiers. The public projection remains the authority.
CREATE FUNCTION mk.search_catalog(terms text,filters jsonb,ordering text,after_id uuid,page_size integer)
RETURNS json LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
WITH source AS MATERIALIZED (
 SELECT id,expired,published_at,closes_at,
 CASE WHEN pay_type='unpaid' THEN 0 ELSE pay_min END AS amount,
 lower(concat_ws(' ',title,company,coalesce(city,'Belum disebutkan'),mode,coalesce(field,'Belum disebutkan'),array_to_string(skills,' '))) AS haystack,
 jsonb_build_object('mode',initcap(mode),'city',coalesce(city,'Belum disebutkan'),
 'durationWeeks',coalesce(duration_weeks::text,'unknown'),'field',coalesce(field,'Belum disebutkan'),
 'verified','true','payType',pay_type,'deadline',CASE WHEN expired THEN 'closed'
 WHEN closes_at IS NULL THEN 'unknown'
 WHEN ((closes_at-interval '1 millisecond') AT TIME ZONE 'Asia/Jakarta')::date <= (statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date + 7 THEN 'soon' ELSE 'later' END) AS attrs
 FROM mk.published_catalog
), facet_values AS (
 SELECT key,jsonb_agg(DISTINCT value ORDER BY value) opts FROM source CROSS JOIN LATERAL jsonb_each_text(attrs) GROUP BY key
), ranked AS MATERIALIZED (
 SELECT id,row_number() OVER(ORDER BY expired,
 CASE WHEN ordering='closing' THEN closes_at END ASC NULLS LAST,
 CASE WHEN ordering='pay' THEN amount END DESC NULLS LAST,published_at DESC,id) AS n
 FROM source
 WHERE NOT EXISTS(SELECT FROM regexp_split_to_table(lower(terms),'[[:space:]]+') word WHERE strpos(haystack,word)=0)
 AND NOT EXISTS(SELECT FROM jsonb_each(filters) f WHERE NOT (f.value ? (attrs->>f.key)))
), start_at AS (SELECT CASE WHEN after_id IS NULL THEN 0 ELSE (SELECT n FROM ranked WHERE id=after_id) END AS pos)
SELECT json_build_object('total',(SELECT count(*) FROM ranked),'valid',pos IS NOT NULL,
 'asOf',to_char(statement_timestamp() AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD'),
 'facets',coalesce((SELECT jsonb_object_agg(key,opts) FROM facet_values),'{}'::jsonb),
 'ids',ARRAY(SELECT id FROM ranked WHERE n>pos ORDER BY n LIMIT greatest(1,least(50,page_size))+1))
FROM start_at
$$;
REVOKE ALL ON FUNCTION mk.search_catalog(text,jsonb,text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mk.search_catalog(text,jsonb,text,uuid,integer) TO mk_runtime;
COMMIT;
