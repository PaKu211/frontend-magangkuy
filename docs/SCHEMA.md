# Kamus skema dan diagram relasi Magangkuy

Skema `mk` • Supabase demo • migrasi 001–019 • 25 Desember 2026. **30 tabel, 44 foreign key.** Diambil dari metadata PostgreSQL tanpa isi baris. Seluruh tabel memakai RLS. Untuk tujuan tiap tabel lihat [panduan](DATABASE-GUIDE.md); untuk indeks, trigger, kebijakan, fungsi dan rollback lihat [database](DATABASE.md) dan berkas SQL di `packages/db`.

Diagram dibagi menurut tabel asal. Panah menuju tabel yang dirujuk; label adalah kolom asal, bukan arah pemberian akses. Simbol `?` menunjukkan kolom boleh NULL. Tipe waktu dengan zona disingkat `timestamptz`. UNIQUE di bawah adalah constraint tabel, bukan seluruh indeks unik parsial.

## Akun dan kewenangan

~~~mermaid
flowchart LR
  users["users"]
  identities["identities"]
  identities -->|"user_id"| users
  organizations["organizations"]
  memberships["memberships"]
  memberships -->|"approved_by"| users
  memberships -->|"org_id, org_kind"| organizations
  memberships -->|"user_id"| users
  programs["programs"]
  programs -->|"campus_id, campus_kind"| organizations
  student_profiles["student_profiles"]
  student_profiles -->|"program_id, campus_id"| programs
  student_profiles -->|"user_id, campus_id, member_role"| memberships
  student_profiles -->|"user_id"| users
  partnerships["partnerships"]
  partnerships -->|"campus_id, campus_kind"| organizations
  partnerships -->|"company_id, company_kind"| organizations
  partnerships -->|"reviewed_by"| users
~~~

### users

`id:uuid` · `display_name:text` · `timezone:text` · `locale:text` · `state:text` · `deleted_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `PRIMARY KEY (id)`

### identities

`id:uuid` · `user_id:uuid` · `issuer:text` · `subject:text` · `created_at:timestamptz`

- `UNIQUE (issuer, subject)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES mk.users(id)`

### organizations

`id:uuid` · `kind:text` · `name:text` · `slug:text` · `state:text` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `UNIQUE (id, kind)`
- `PRIMARY KEY (id)`
- `UNIQUE (slug)`

### memberships

`id:uuid` · `user_id:uuid` · `org_id:uuid` · `org_kind:text` · `role:text` · `state:text` · `approved_by:uuid?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (approved_by) REFERENCES mk.users(id)`
- `FOREIGN KEY (org_id, org_kind) REFERENCES mk.organizations(id, kind)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES mk.users(id)`
- `UNIQUE (user_id, org_id, role)`

### programs

`id:uuid` · `campus_id:uuid` · `campus_kind:text?` · `code:text` · `name:text` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (campus_id, campus_kind) REFERENCES mk.organizations(id, kind)`
- `UNIQUE (campus_id, code)`
- `UNIQUE (id, campus_id)`
- `PRIMARY KEY (id)`

### student_profiles

`id:uuid` · `user_id:uuid` · `campus_id:uuid` · `member_role:text?` · `program_id:uuid?` · `student_ref:bytea?` · `semester:smallint?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `PRIMARY KEY (id)`
- `FOREIGN KEY (program_id, campus_id) REFERENCES mk.programs(id, campus_id)`
- `UNIQUE (user_id, campus_id)`
- `FOREIGN KEY (user_id, campus_id, member_role) REFERENCES mk.memberships(user_id, org_id, role)`
- `FOREIGN KEY (user_id) REFERENCES mk.users(id)`

### partnerships

`id:uuid` · `campus_id:uuid` · `campus_kind:text?` · `company_id:uuid` · `company_kind:text?` · `state:text` · `reviewed_by:uuid?` · `reviewed_at:timestamptz?` · `expires_at:timestamptz?` · `reason:text?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (campus_id, campus_kind) REFERENCES mk.organizations(id, kind)`
- `UNIQUE (campus_id, company_id)`
- `FOREIGN KEY (company_id, company_kind) REFERENCES mk.organizations(id, kind)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewed_by) REFERENCES mk.users(id)`

## Katalog dan seleksi

~~~mermaid
flowchart LR
  listings["listings"]
  listings -->|"campus_id, company_id"| partnerships
  assignments["assignments"]
  assignments -->|"listing_id"| listings
  assignments -->|"membership_id"| memberships
  bookmarks["bookmarks"]
  bookmarks -->|"listing_id"| listings
  bookmarks -->|"user_id"| users
  applications["applications"]
  applications -->|"listing_id"| listings
  applications -->|"owner_id"| users
  status_events["status_events"]
  status_events -->|"actor_id"| users
  status_events -->|"application_id"| applications
  notes["notes"]
  notes -->|"application_id, owner_id"| applications
  attachments["attachments"]
  attachments -->|"application_id, owner_id"| applications
  attachments -->|"document_version_id, owner_id"| document_versions
~~~

### listings

`id:uuid` · `campus_id:uuid` · `company_id:uuid` · `title:text` · `description:text` · `requirements:text` · `benefits:text?` · `mode:text` · `city:text?` · `duration_weeks:integer?` · `pay_type:text` · `pay_min:bigint?` · `pay_max:bigint?` · `pay_period:text?` · `channel:text` · `source_url:text?` · `checked_at:timestamptz?` · `closes_at:timestamptz?` · `source_zone:text` · `precision:text` · `state:text` · `published_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer` · `field:text?` · `skills:text[]`

- `FOREIGN KEY (campus_id, company_id) REFERENCES mk.partnerships(campus_id, company_id)`
- `PRIMARY KEY (id)`

### assignments

`id:uuid` · `listing_id:uuid` · `membership_id:uuid` · `revoked_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (listing_id) REFERENCES mk.listings(id)`
- `UNIQUE (listing_id, membership_id)`
- `FOREIGN KEY (membership_id) REFERENCES mk.memberships(id)`
- `PRIMARY KEY (id)`

### bookmarks

`user_id:uuid` · `listing_id:uuid` · `created_at:timestamptz`

- `FOREIGN KEY (listing_id) REFERENCES mk.listings(id)`
- `PRIMARY KEY (user_id, listing_id)`
- `FOREIGN KEY (user_id) REFERENCES mk.users(id)`

### applications

`id:uuid` · `owner_id:uuid` · `listing_id:uuid?` · `kind:text` · `title_snapshot:text` · `company_snapshot:text` · `source_url:text?` · `closes_at:timestamptz?` · `status:mk.stage` · `submitted_at:timestamptz?` · `archived_at:timestamptz?` · `consent_version:text?` · `consent_at:timestamptz?` · `shared_profile:jsonb?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer` · `source_zone:text?` · `deadline_precision:text?`

- `UNIQUE (id, owner_id)`
- `FOREIGN KEY (listing_id) REFERENCES mk.listings(id)`
- `FOREIGN KEY (owner_id) REFERENCES mk.users(id)`
- `PRIMARY KEY (id)`

### status_events

`id:uuid` · `application_id:uuid` · `seq:integer` · `from_status:mk.stage?` · `to_status:mk.stage` · `actor_id:uuid?` · `origin:text` · `occurred_at:timestamptz` · `reason_code:text?` · `created_at:timestamptz`

- `FOREIGN KEY (actor_id) REFERENCES mk.users(id)`
- `FOREIGN KEY (application_id) REFERENCES mk.applications(id)`
- `UNIQUE (application_id, seq)`
- `PRIMARY KEY (id)`

### notes

`id:uuid` · `application_id:uuid` · `owner_id:uuid` · `body:text` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (application_id, owner_id) REFERENCES mk.applications(id, owner_id)`
- `PRIMARY KEY (id)`

### attachments

`application_id:uuid` · `document_version_id:uuid` · `owner_id:uuid` · `shared_at:timestamptz` · `revoked_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (application_id, owner_id) REFERENCES mk.applications(id, owner_id)`
- `FOREIGN KEY (document_version_id, owner_id) REFERENCES mk.document_versions(id, owner_id)`
- `PRIMARY KEY (application_id, document_version_id)`

## Berkas dan privasi

~~~mermaid
flowchart LR
  documents["documents"]
  documents -->|"owner_id"| users
  document_versions["document_versions"]
  document_versions -->|"document_id, owner_id"| documents
  download_grants["download_grants"]
  download_grants -->|"version_id, owner_id"| document_versions
  document_cleanup["document_cleanup"]
  document_cleanup -->|"version_id"| document_versions
  document_limits["document_limits"]
  privacy_requests["privacy_requests"]
  privacy_requests -->|"owner_id"| users
~~~

### documents

`id:uuid` · `owner_id:uuid` · `kind:text` · `label:text` · `archived_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `UNIQUE (id, owner_id)`
- `FOREIGN KEY (owner_id) REFERENCES mk.users(id)`
- `PRIMARY KEY (id)`

### document_versions

`id:uuid` · `document_id:uuid` · `owner_id:uuid` · `revision:integer` · `object_key:text` · `byte_size:integer` · `media_type:text` · `scan_state:text` · `purged_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer` · `content_digest:bytea?`

- `FOREIGN KEY (document_id, owner_id) REFERENCES mk.documents(id, owner_id)`
- `UNIQUE (document_id, revision)`
- `UNIQUE (id, owner_id)`
- `UNIQUE (object_key)`
- `PRIMARY KEY (id)`

### download_grants

`token_digest:bytea` · `owner_id:uuid` · `version_id:uuid` · `created_at:timestamptz` · `expires_at:timestamptz`

- `PRIMARY KEY (token_digest)`
- `FOREIGN KEY (version_id, owner_id) REFERENCES mk.document_versions(id, owner_id)`

### document_cleanup

`version_id:uuid` · `retry_at:timestamptz` · `done_at:timestamptz?`

- `PRIMARY KEY (version_id)`
- `FOREIGN KEY (version_id) REFERENCES mk.document_versions(id)`

### document_limits

`scope:text` · `fingerprint:text` · `resets_at:timestamptz` · `hits:integer`

- `PRIMARY KEY (scope, fingerprint)`

### privacy_requests

`id:uuid` · `owner_id:uuid` · `kind:text` · `state:text` · `requested_at:timestamptz` · `completed_at:timestamptz?` · `reason_code:text?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer` · `request_key:uuid?` · `export_format:text?`

- `FOREIGN KEY (owner_id) REFERENCES mk.users(id)`
- `PRIMARY KEY (id)`
- `UNIQUE (owner_id, request_key)`

## Moderasi dan komunikasi

~~~mermaid
flowchart LR
  reports["reports"]
  reports -->|"listing_id"| listings
  reports -->|"reporter_id"| users
  reports -->|"reviewer_id"| users
  reviews["reviews"]
  reviews -->|"listing_id"| listings
  reviews -->|"reviewer_id"| users
  announcements["announcements"]
  announcements -->|"author_id"| users
  announcements -->|"campus_id"| organizations
  publication_requests["publication_requests"]
  publication_requests -->|"actor_id"| users
  publication_requests -->|"campus_id"| organizations
  reminders["reminders"]
  reminders -->|"application_id, owner_id"| applications
  reminders -->|"owner_id"| users
  reminders -->|"owner_id, listing_id"| bookmarks
  notifications["notifications"]
  notifications -->|"user_id"| users
  outbox["outbox"]
~~~

### reports

`id:uuid` · `listing_id:uuid` · `reporter_id:uuid` · `category:text` · `details:text?` · `state:text` · `reviewer_id:uuid?` · `resolution:text?` · `resolved_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (listing_id) REFERENCES mk.listings(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reporter_id) REFERENCES mk.users(id)`
- `UNIQUE (reporter_id, listing_id)`
- `FOREIGN KEY (reviewer_id) REFERENCES mk.users(id)`

### reviews

`id:uuid` · `listing_id:uuid` · `reviewer_id:uuid` · `listing_version:integer` · `decision:text` · `reason:text` · `created_at:timestamptz`

- `FOREIGN KEY (listing_id) REFERENCES mk.listings(id)`
- `UNIQUE (listing_id, listing_version)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewer_id) REFERENCES mk.users(id)`

### announcements

`id:uuid` · `campus_id:uuid` · `author_id:uuid` · `title:text` · `body:text` · `published_at:timestamptz` · `withdrawn_at:timestamptz?` · `version:integer`

- `FOREIGN KEY (author_id) REFERENCES mk.users(id)`
- `FOREIGN KEY (campus_id) REFERENCES mk.organizations(id)`
- `PRIMARY KEY (id)`

### publication_requests

`actor_id:uuid` · `request_key:uuid` · `campus_id:uuid` · `payload:jsonb` · `target_id:uuid?`

- `FOREIGN KEY (actor_id) REFERENCES mk.users(id)`
- `FOREIGN KEY (campus_id) REFERENCES mk.organizations(id)`
- `PRIMARY KEY (actor_id, request_key)`

### reminders

`id:uuid` · `owner_id:uuid` · `application_id:uuid?` · `listing_id:uuid?` · `kind:text` · `due_at:timestamptz` · `zone:text` · `state:text` · `channel:text` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `FOREIGN KEY (application_id, owner_id) REFERENCES mk.applications(id, owner_id)`
- `FOREIGN KEY (owner_id) REFERENCES mk.users(id)`
- `FOREIGN KEY (owner_id, listing_id) REFERENCES mk.bookmarks(user_id, listing_id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`

### notifications

`id:uuid` · `user_id:uuid` · `event_key:text` · `type:text` · `resource_id:uuid` · `read_at:timestamptz?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `PRIMARY KEY (id)`
- `UNIQUE (user_id, event_key)`
- `FOREIGN KEY (user_id) REFERENCES mk.users(id)`

### outbox

`id:uuid` · `event_key:text` · `channel:text` · `aggregate_id:uuid` · `state:text` · `attempts:integer` · `next_at:timestamptz` · `lease_until:timestamptz?` · `last_error_code:text?` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `UNIQUE (event_key, channel)`
- `PRIMARY KEY (id)`

## Keandalan dan audit

~~~mermaid
flowchart LR
  request_keys["request_keys"]
  request_keys -->|"actor_id"| users
  audit_events["audit_events"]
  audit_events -->|"actor_id"| users
  audit_events -->|"org_id"| organizations
  ai_usage["ai_usage"]
~~~

### request_keys

`id:uuid` · `actor_id:uuid` · `operation:text` · `key:text` · `body_digest:bytea` · `result_id:uuid?` · `expires_at:timestamptz` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer` · `result_version:integer?`

- `FOREIGN KEY (actor_id) REFERENCES mk.users(id)`
- `UNIQUE (actor_id, operation, key)`
- `PRIMARY KEY (id)`

### audit_events

`id:uuid` · `actor_id:uuid?` · `org_id:uuid?` · `action:text` · `target_type:text` · `target_id:uuid` · `result:text` · `trace_id:uuid` · `reason_code:text?` · `created_at:timestamptz`

- `FOREIGN KEY (actor_id) REFERENCES mk.users(id)`
- `FOREIGN KEY (org_id) REFERENCES mk.organizations(id)`
- `PRIMARY KEY (id)`

### ai_usage

`bucket:text` · `day_utc:date` · `count:integer` · `units:bigint` · `created_at:timestamptz` · `updated_at:timestamptz` · `version:integer`

- `PRIMARY KEY (bucket, day_utc)`
