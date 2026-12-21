# Desain PostgreSQL · Model logis dan fisik

Spesifikasi untuk migrasi Drizzle. Belum dijalankan pada database. Pisahkan skema domain dari tabel provider. Gunakan UUID sebagai id utama setiap entitas kecuali kunci gabungan yang dinyatakan eksplisit. Semua tabel mencatat created_at timestamptz default now(). Baris yang dapat berubah memiliki updated_at dan version integer mulai 1. Tanda ? berarti nullable, → berarti FK, U berarti unik. Teks status menggunakan CHECK atau tabel referensi. Nilai waktu berupa timestamptz kecuali disebut lain.

~~~mermaid
erDiagram
  USERS ||--o{ IDENTITIES : authenticates
  USERS ||--o{ MEMBERSHIPS : joins
  ORGANIZATIONS ||--o{ MEMBERSHIPS : groups
  ORGANIZATIONS ||--o{ LISTINGS : offers
  LISTINGS ||--o{ BOOKMARKS : saved
  USERS ||--o{ BOOKMARKS : owns
  LISTINGS o|--o{ APPLICATIONS : receives
  USERS ||--o{ APPLICATIONS : tracks
  APPLICATIONS ||--|{ STATUS_EVENTS : records
  APPLICATIONS ||--o{ NOTES : has
  APPLICATIONS ||--o{ REMINDERS : schedules
  USERS ||--o{ DOCUMENTS : owns
  DOCUMENTS ||--|{ DOCUMENT_VERSIONS : versions
  DOCUMENT_VERSIONS ||--o{ ATTACHMENTS : selected
  APPLICATIONS ||--o{ ATTACHMENTS : shares
~~~

## Kamus data

### Identitas dan lingkup

| Tabel | Kolom bisnis | Invarian |
|---|---|---|
| users | display_name text, timezone text, locale text, state text, deleted_at? | state active, suspended, deletion_pending, erased. Tidak menyimpan password |
| identities | user_id → users, issuer text, subject text | U(issuer,subject). Jangan memakai email sebagai PK |
| organizations | kind text, name text, slug text, state text | U(slug), kind university atau company, status organisasi terpisah dari kemitraan |
| programs | campus_id → organizations, code text, name text | U(campus_id,code), kampus bertipe university |
| memberships | user_id → users, org_id → organizations, role text, state text, approved_by? → users | U(user_id,org_id,role), student, recruiter, moderator, campus_admin. Periksa jenis institusi |
| student_profiles | user_id → users, campus_id → organizations, program_id? → programs, student_ref? text, semester? smallint | U(user_id,campus_id), semester >0. Referensi internal terenkripsi bila diperlukan. FK gabungan prodi dan kampus |
| partnerships | campus_id, company_id → organizations, state text, reviewed_by? → users, reviewed_at?, expires_at?, reason? text | U(campus_id,company_id), pending, verified, rejected, suspended. Periksa masa berlaku saat akses |

### Katalog dan proses seleksi

| Tabel | Kolom bisnis | Invarian |
|---|---|---|
| listings | campus_id, company_id → organizations, title, description, requirements, benefits?, mode, city?, duration_weeks? int, pay_type, pay_min?, pay_max? bigint, pay_period?, channel, source_url?, checked_at?, closes_at?, source_zone, precision, state, published_at? | channel internal atau redirect. Redirect wajib URL. Draft, pending, published, returned, suspended, closed. Simpan kode lowercase. Internal wajib tenggat dan kemitraan aktif |
| assignments | listing_id → listings, membership_id → memberships, revoked_at? | U(listing_id,membership_id), hanya recruiter aktif perusahaan tersebut |
| bookmarks | user_id → users, listing_id → listings | PK(user_id,listing_id). Lepas tidak menghapus lamaran |
| applications | owner_id → users, listing_id? → listings, kind, title_snapshot, company_snapshot, source_url?, closes_at?, status, submitted_at?, archived_at?, consent_version?, consent_at?, shared_profile? jsonb | Internal wajib listing, persetujuan, ringkasan bidang yang dibagikan dan waktu. Eksternal tanpa listing, profil bersama atau persetujuan berbagi. Simpan snapshot agar perubahan katalog tidak menulis ulang riwayat |
| status_events | application_id → applications, seq int, from_status?, to_status, actor_id? → users, origin, occurred_at, reason_code? | U(application_id,seq), mulai 1, hanya tambah. origin self, partner, system. Transisi menurut SRS |
| notes | application_id, owner_id, body text | FK gabungan ke applications(id,owner_id), 1–4.000 karakter. Privat |
| reports | listing_id → listings, reporter_id → users, category, details?, state, reviewer_id? → users, resolution?, resolved_at? | open, investigating, resolved, dismissed. Batasi satu laporan terbuka per pelapor dan posisi |
| reviews | listing_id → listings, reviewer_id → users, listing_version int, decision, reason? | U(listing_id,listing_version), perubahan material membuat versi baru |

### Dokumen, jadwal dan operasi

| Tabel | Kolom bisnis | Invarian |
|---|---|---|
| documents | owner_id → users, kind, label, archived_at? | cv, portfolio, transcript, letter. Objek privat |
| document_versions | document_id, owner_id, revision int, object_key text, byte_size int, media_type, scan_state, purged_at? | FK gabungan ke documents, U(document_id,revision), U(object_key), ukuran 1–5242880. quarantine, ready, blocked, purged |
| attachments | application_id, document_version_id, owner_id, shared_at, revoked_at? | PK(application_id,document_version_id). Dua FK gabungan memastikan pemilik sama. Hanya internal dan versi ready |
| reminders | owner_id → users, application_id?, listing_id?, kind, due_at, zone, state, channel | Tepat satu target. FK gabungan pemilik ke lamaran atau bookmark. Waktu UTC, status scheduled, cancelled, fired |
| notifications | user_id → users, event_key, type, resource_id uuid, read_at? | U(user_id,event_key). Cek ulang akses saat mengikuti tautan |
| outbox | event_key, channel, aggregate_id uuid, state, attempts int, next_at, lease_until?, last_error_code? | U(event_key,channel), pending, leased, delivered, dead. Referensi minimal |
| request_keys | actor_id → users, operation, key, body_digest, result_id? uuid, expires_at | U(actor_id,operation,key), simpan minimal 24 jam, tanpa badan mentah |
| ai_usage | bucket, day_utc date, count int, units bigint | PK(bucket,day_utc), bucket global atau akun tersamarkan. Hitung atomik |
| audit_events | actor_id? → users, org_id? → organizations, action, target_type, target_id uuid, result, trace_id uuid, reason_code? | Tambah saja melalui role khusus, tanpa isi dokumen |
| privacy_requests | owner_id → users, kind, state, requested_at, completed_at?, reason_code? | export atau erase, satu proses terbuka per jenis dan pemilik |

Gunakan UNIQUE(id,owner_id) pada target FK gabungan dan UNIQUE(id,campus_id) pada programs. Untuk FK ke bookmarks ikuti urutan user_id, listing_id. Saat melepas bookmark batalkan dan hapus pengingat bookmark dalam transaksi. Hindari CASCADE dari perusahaan atau kampus ke riwayat. Gunakan RESTRICT untuk bukti lamaran. Pseudonimisasi identitas sesuai kebijakan retensi. Tidak boleh menyimpan lampiran sebagai blob di tabel.

## Contoh batasan dan indeks untuk migrasi

~~~sql
ALTER TABLE applications ADD CONSTRAINT valid_source CHECK (
 (kind = 'external' AND listing_id IS NULL AND shared_profile IS NULL
  AND consent_at IS NULL AND consent_version IS NULL)
 OR (kind = 'internal' AND listing_id IS NOT NULL AND submitted_at IS NOT NULL
  AND consent_at IS NOT NULL AND consent_version IS NOT NULL AND shared_profile IS NOT NULL)
);
CREATE UNIQUE INDEX one_submission ON applications(owner_id,listing_id) WHERE kind='internal';
CREATE INDEX my_active ON applications(owner_id,updated_at DESC,id DESC) WHERE archived_at IS NULL;
CREATE INDEX open_positions ON listings(campus_id,published_at DESC,id DESC) WHERE state='published';
CREATE INDEX candidates ON applications(listing_id,status,submitted_at DESC) WHERE kind='internal';
CREATE INDEX due_reminders ON reminders(due_at,id) WHERE state='scheduled';
CREATE INDEX pending_delivery ON outbox(next_at,id) WHERE state='pending';
ALTER TABLE reminders ADD CHECK (num_nonnulls(application_id,listing_id)=1);
~~~

Semua pembeda kind, status dan owner wajib NOT NULL. Terapkan CHECK waktu submitted_at kosong hanya pada preparing. Periksa rencana kueri dengan EXPLAIN ANALYZE pada fixture. Mulai dari pencarian sederhana dan ukur sebelum menambah ekstensi trigram. Gunakan cursor stabil dengan pasangan waktu dan ID.

## Otorisasi di database

Role migrator memiliki tabel. Runtime bukan pemilik, bukan superuser dan tanpa BYPASSRLS. Cabut akses publik pada skema privat. Pada setiap transaksi setel konteks menggunakan parameter terikat dari sesi yang diverifikasi, bukan body. Contoh pola untuk tabel notes setelah grant minimal kepada role aplikasi.

~~~sql
BEGIN;
SELECT set_config('app.user_id', $1, true);
-- Jalankan operasi terparameter pada koneksi transaksi yang sama.
COMMIT;
~~~

~~~sql
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes FORCE ROW LEVEL SECURITY;
CREATE POLICY private_notes ON notes FOR ALL TO app_runtime
 USING (owner_id = nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK (owner_id = nullif(current_setting('app.user_id',true),'')::uuid);
~~~

Parameter $1 berada di prepared statement driver. Tanpa konteks akses ditolak. Jangan memakai SET lintas sesi pada pool. RLS row-level tidak menyembunyikan kolom. Untuk kandidat gunakan proyeksi terbatas melalui operasi terotorisasi yang mengecek assignment, membership, partnership dan status aktif. Jangan memberi perekrut SELECT bebas pada applications.

| Kelompok | Baca | Tulis |
|---|---|---|
| Katalog | Publikasi aktif atau pemilik draf dalam lingkup | Mitra ditugaskan, kurator sesuai tahap |
| Profil, bookmark, catatan, arsip, reminder | Hanya pemilik | Pemilik, pekerja jadwal hanya operasi terbatas |
| Kandidat | Pemilik dan proyeksi resmi untuk penugasan aktif | Fungsi transisi dengan kunci baris |
| Berkas | Pemilik atau lampiran yang dibagikan dan belum dicabut | Upload pemilik, pemindai mengubah status |
| Moderasi | Moderator institusi, pelapor melihat status terbatas | Keputusan sesuai lingkup, audit wajib |
| Outbox, kuota, audit | Operator terbatas | Layanan khusus, tanpa izin klien |

## Konsistensi dan migrasi

Kunci listing lalu lamaran lalu versi berkas dalam urutan konsisten. Cek jam database setelah lock. Status baru, nomor urut, versi, histori dan outbox berada dalam commit yang sama. Dua pengiriman berbeda ke posisi sama menghasilkan satu baris dan satu konflik. Perubahan arsip tidak menambah peristiwa seleksi. Koreksi lewat peristiwa baru setelah prosedur disetujui.

Urutan migrasi: identitas → organisasi → katalog → lamaran → dokumen → antrean → kebijakan dan grant. Bangun ulang dari nol pada PostgreSQL sementara dan uji upgrade dari rilis sebelumnya. Fixture minimal dua kampus, dua mitra, tiga mahasiswa, satu penugasan dicabut, satu posisi tutup, dua versi CV dummy. Jangan mengimpor akun atau kunci SQLite demo. Pindahkan hanya contoh sintetis melalui transformasi tervalidasi.
