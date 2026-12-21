-- Dedicated reader for the demonstration Worker. Set credentials out of band.
CREATE ROLE mk_catalog_demo NOLOGIN NOINHERIT CONNECTION LIMIT 5;
ALTER ROLE mk_catalog_demo SET statement_timeout='4000ms';
ALTER ROLE mk_catalog_demo SET idle_in_transaction_session_timeout='5000ms';
ALTER ROLE mk_catalog_demo SET default_transaction_read_only=on;
GRANT USAGE ON SCHEMA mk TO mk_catalog_demo;
GRANT SELECT ON mk.published_catalog TO mk_catalog_demo;
GRANT EXECUTE ON FUNCTION mk.search_catalog(text,jsonb,text,uuid,integer),mk.eligible(uuid,uuid) TO mk_catalog_demo;
