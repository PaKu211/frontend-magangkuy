-- Destructive. Only use on an isolated fixture or after verified export and approval.
BEGIN;
DROP TABLE
  mk.privacy_requests,
  mk.audit_events,
  mk.ai_usage,
  mk.request_keys,
  mk.outbox,
  mk.notifications,
  mk.reminders,
  mk.attachments,
  mk.document_versions,
  mk.documents,
  mk.reviews,
  mk.reports,
  mk.notes,
  mk.status_events,
  mk.applications,
  mk.bookmarks,
  mk.assignments,
  mk.listings,
  mk.partnerships,
  mk.student_profiles,
  mk.programs;
DROP FUNCTION mk.actor(),mk.eligible(uuid,uuid),mk.recruits(uuid),
  mk.check_assignment(),mk.check_listing(),mk.check_attachment(),mk.record_stage(),
  mk.candidate_list(uuid),mk.advance(uuid,integer,mk.stage),
  mk.submit_internal(uuid,integer,text,boolean,uuid[]),mk.report_queue(uuid);
DROP DOMAIN mk.stage;
COMMIT;
