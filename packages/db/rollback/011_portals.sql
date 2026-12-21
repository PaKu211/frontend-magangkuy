BEGIN;
DROP TRIGGER revoke_partner ON mk.partnerships;
DROP TRIGGER revoke_member ON mk.memberships;
DROP TRIGGER revoke_org ON mk.organizations;
DROP TRIGGER revoke_person ON mk.users;
DROP FUNCTION mk.drop_assignments();
DROP FUNCTION mk.staffing(uuid);
COMMIT;
