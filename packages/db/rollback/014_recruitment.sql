BEGIN;
DROP FUNCTION mk.shared_cv(uuid,uuid,boolean),mk.recruitment_board(),mk.recruitment_write(uuid,jsonb);
COMMIT;
