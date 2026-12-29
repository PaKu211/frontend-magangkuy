# Desain PostgreSQL · Model logis dan fisik

Baru mengambil alih proyek? Mulai dari [panduan database untuk pengelola](DATABASE-GUIDE.md), lalu gunakan dokumen ini untuk rincian teknis. Status cloud dan tindak lanjut ada di [kesiapan produksi](PRODUCTION-READINESS.md).

Implementasi SQL berurutan di packages/db, diuji lokal pada PostgreSQL 17.12 dan PGlite. Lihat keputusan M14.2 di bagian akhir untuk perbedaan dari model awal. Pisahkan skema domain dari tabel provider. Gunakan UUID sebagai id utama setiap entitas kecuali kunci gabungan yang dinyatakan eksplisit. Semua tabel mencatat created_at timestamptz default now(). Baris yang dapat berubah memiliki updated_at dan version integer mulai 1. Tanda ? berarti nullable, → berarti FK, U berarti unik. Teks status menggunakan CHECK atau tabel referensi. Nilai waktu berupa timestamptz kecuali disebut lain.

## Migrasi 014 · penerbitan kampus

[014_campus_publishing.sql](../packages/db/014_campus_publishing.sql) menambah `announcements` dan `publication_requests`, keduanya ber-RLS tanpa akses tabel langsung bagi runtime. View `public_announcements` hanya memuat publikasi kampus aktif tanpa penulis/alasan. Receipt menyimpan payload untuk menolak pemakaian kunci yang sama dengan isi berbeda; tidak berisi CV atau data mahasiswa.

Fungsi `publish_campus` memeriksa aktor aktif, konteks peran/MFA yang dipasang server, keanggotaan kampus, kemitraan dan konflik kepentingan. Registrasi mitra membuat organisasi + kemitraan tanpa user/identity/membership perusahaan. Lowongan memakai tabel `listings` yang ada sehingga langsung masuk katalog persisten, bukan fixture. Semua mutasi termasuk audit dan receipt berjalan dalam satu transaksi; unique key dan row lock menangani retry.

Migrasi ini terpisah dari `staging/014_demo_briefs.sql` (pembaruan isi demo lama). Terapkan hanya setelah 013 pada database target terisolasi. Uji `packages/db/publishing.test.ts` memakai data lama, role nonpemilik, replay, penolakan lintas kampus dan rollback. Uji PGlite tidak menggantikan PostgreSQL native.

Pada 24 Desember 2026, Supabase demo mencatat `20261224132600_mk_014_campus_publishing`. Verifikasi metadata: 30/30 tabel `mk` ber-RLS, `mk_runtime` dapat membaca view tetapi tidak dapat langsung menyisipkan pengumuman. `anon` dan `authenticated` tidak dapat memanggil `mk.publish_campus`. Ini bukan aktivasi fitur publikasi pada Worker.

Rollback: ekspor pengumuman, receipt dan audit dahulu, hentikan penerbitan, lalu gunakan [rollback 014](../packages/db/rollback/014_campus_publishing.sql). Rollback menghapus tabel pengumuman/receipt baru, tetapi mempertahankan organisasi, kemitraan, lowongan dan audit yang telah dibuat. Jangan menjalankan rollback tanpa salinan data.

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
| reports | listing_id → listings, reporter_id → users, category, details?, state, reviewer_id? → users, resolution?, resolved_at? | open, investigating, resolved, dismissed. Satu laporan per pelapor dan posisi, termasuk setelah selesai sesuai M13 |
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
CREATE POLICY private_notes ON notes FOR ALL TO mk_runtime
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

Urutan migrasi dimulai dari identitas → organisasi → katalog → lamaran → dokumen → antrean → kebijakan dan grant. Bangun ulang dari nol pada PostgreSQL sementara dan uji upgrade dari rilis sebelumnya. Fixture minimal dua kampus, dua mitra, tiga mahasiswa, satu penugasan dicabut, satu posisi tutup, dua versi CV dummy. Jangan mengimpor akun atau kunci SQLite demo. Pindahkan hanya contoh sintetis melalui transformasi tervalidasi.

## M14.2 · Implementasi dan batas akses

Migrasi 003 menambahkan 21 tabel ke empat tabel awal. Seluruh 25 tabel memakai RLS. Migrasi 001 dan 002 tetap utuh. Kode mengikuti pola SQL yang sudah digunakan repositori. Belum ada generator Drizzle. PostgreSQL minimal 15 diperlukan untuk indeks unik NULLS NOT DISTINCT pada jadwal.

### Pemasangan dan pemulihan

1. Siapkan database uji kosong. Pisahkan pemilik migrasi dari role mk_runtime yang bukan superuser, bukan pemilik dan tidak memiliki BYPASSRLS atau hak mewarisi pemilik. Buat role mk_runtime NOLOGIN NOBYPASSRLS sebelum migrasi pertama. Jangan memberikan kredensial SQL kepada browser.
2. Jalankan 001_identity.sql, 002_profile.sql dan 003_domain.sql dari packages/db sesuai urutan dengan psql -X -v ON_ERROR_STOP=1. Pada instalasi yang sudah memakai 002, ambil cadangan tervalidasi lalu jalankan 003 saja. Setiap berkas memiliki transaksi sendiri. Jangan memuat direktori fixtures atau rollback sebagai migrasi.
3. Verifikasi jumlah tabel dan kebijakan menggunakan role runtime. Ulangi pengujian akses sebelum menyambungkan adapter. Aktifkan flag hanya setelah persyaratan layanan terpenuhi.
4. Jika migrasi 003 gagal, transaksi dibatalkan. Jika perlu kembali ke kode lama setelah commit, hentikan penulisan dan gunakan kode 002 dengan tabel tambahan tetap ada. Untuk membatalkan skema pada database sementara, jalankan packages/db/rollback/003_domain.sql sebagai pemilik. Skrip menghapus data 21 tabel baru dan mempertahankan 001–002. Untuk data nyata, lakukan ekspor terverifikasi dan rekonsiliasi sebelum tindakan destruktif. Hindari DROP SCHEMA CASCADE.

### Model kepercayaan

API harus memverifikasi identitas dan mengikat app.user_id serta app.mfa memakai set_config dengan parameter ketiga true pada koneksi transaksi yang sama. Nilai berasal dari sesi yang diverifikasi server. Pengaturan PostgreSQL tersebut tidak mengautentikasi pemanggil. Jangan berikan akses SQL langsung ke pengguna. Pemilik migrasi dapat melewati RLS dan tidak boleh menjadi role aplikasi. Fungsi SECURITY DEFINER memakai search_path tetap dan objek berkualifikasi skema.

| Operasi | Kontrak SQL |
|---|---|
| Profil | student_profiles memakai keanggotaan mahasiswa dan pasangan prodi–kampus. student_ref disiapkan sebagai bytea untuk ciphertext tanpa grant runtime. |
| Katalog | Lowongan yang diterbitkan terlihat sesuai waktu publikasi. Jalur internal memerlukan pasangan kampus dan perusahaan terverifikasi serta aktif. Lowongan kedaluwarsa tetap dapat dibaca untuk riwayat. |
| Pengajuan | mk.submit_internal(position_id, expected, policy_version, confirmed, versions) memerlukan akun mahasiswa aktif di kampus terkait. Server wajib memvalidasi versi kebijakan dan data yang ditampilkan sebelum memanggil. Fungsi mengunci posisi, memeriksa tenggat dan versi PDF siap termasuk satu CV, lalu mencatat snapshot, persetujuan, riwayat, lampiran dan outbox secara atomik. |
| Riwayat | mk.advance(application, expected, destination) memeriksa pemilik atau penugasan, versi dan transisi. Arsip tidak mengubah riwayat. Penarikan mencabut lampiran. Versi usang menghasilkan SQLSTATE 40001, pelanggaran unik 23505, izin 42501 dan invarian 23514. |
| Perekrut | mk.candidate_list(position_id) hanya mengembalikan id lamaran, nama, prodi, tahap, versi dan referensi berkas yang diizinkan. Periksa lagi izin saat mengunduh. Tidak ada akses ke object_key, arsip atau catatan. |
| Pengaduan | mk.report_queue(campus) memerlukan MFA dan moderator atau admin aktif tanpa konflik perusahaan. Kolom pelapor disembunyikan. Teks bebas tetap harus diperiksa agar tidak mengandung identitas. |
| Operasi | Tabel antrean, audit, kuota, keputusan, penugasan dan kunci permintaan tidak memberikan akses langsung kepada mk_runtime. Dokumen dan permintaan privasi hanya dapat dibaca melalui kolom terbatas. |

### Pekerjaan adapter lanjutan

Gunakan status kemitraan pending untuk belum terverifikasi. Keanggotaan menggunakan pending, active dan revoked sesuai 001. Keputusan penangguhan anggota memerlukan pemetaan eksplisit dari simulasi sebelum aktivasi. Gunakan transaksi terotorisasi untuk perubahan kemitraan, publikasi, audit, ekspor dan penghapusan. Peran pekerja serta operasi khusus untuk pemindai, antrean, kuota, idempotensi HTTP dan penyimpanan objek belum diaktifkan. Satu pengajuan unik tetap memerlukan pemetaan konflik dan replay oleh API. Jangan memindahkan isi sessionStorage atau identitas contoh ke database nyata.

## M14.3 · Migrasi 004 dan adapter akun

Terapkan packages/db/004_personal.sql sebagai pemilik skema setelah 003. Tidak ada perubahan pada identitas atau penyedia login. Migrasi menambahkan source_zone dan deadline_precision yang boleh kosong untuk data lama, indeks halaman, pemeliharaan waktu peristiwa eksternal dan pembaruan versi lamaran saat catatan berubah. Hak runtime untuk request_keys tetap melalui fungsi terbatas. Gunakan login nonpemilik yang mewarisi mk_runtime tanpa BYPASSRLS.

Setiap permintaan membuka transaksi, menyelesaikan identitas dan mengikat app.user_id secara lokal. mk.actor menolak akun nonaktif. POST personal memakai kunci transaksi per pemilik dan menyimpan digest input tervalidasi, jenis operasi, kunci, id hasil dan versi awal tanpa badan mentah. Tanda terima tetap berlaku sampai pembersihan terjadwal setelah masa minimal 24 jam. Pekerja pembersihan belum aktif. Pencocokan duplikat memeriksa metadata lamaran eksternal milik pengguna termasuk arsip. Ukur kembali biaya pemindaian per akun sebelum skala besar.

Rollback aplikasi dilakukan dengan mematikan PERSONAL_ENABLED dan mempertahankan skema tambahan. Untuk pengujian sementara, packages/db/rollback/004_personal.sql menghapus fungsi, indeks dan kolom baru sebelum rollback 003. Baris lamaran dipertahankan, tetapi presisi tanggal, zona dan versi tanda terima akan hilang. Jangan menjalankan rollback skema pada data nyata tanpa ekspor tervalidasi dan rekonsiliasi tanda terima terlebih dahulu.

## M14.4 · Migrasi 005_documents.sql

Setelah 004, cadangkan database dan inventaris objek privat, lalu jalankan 005 dengan pemilik skema. Migrasi menambah content_digest, indeks, download_grants dengan RLS serta fungsi khusus mk_runtime. Fungsi SECURITY DEFINER memakai search_path tetap dan membatasi operasi ke mk.actor(). Koneksi API mengatur identitas lokal transaksi. Jangan memberikan role runtime kepada browser. Versi lama tanpa digest tidak mendapat tiket. Pindai ulang dan verifikasi sebelum migrasi konten lama.

Reservasi diserialkan per pemilik. Nomor revisi tetap terpakai setelah penghapusan. Hanya hash tiket tersimpan. Tiket habis dibersihkan ketika pemilik meminta tiket baru. Audit mencatat reservasi, hasil pindai, penukaran dan pencabutan tanpa isi PDF. Rekonsiliasi objek yang masih tersisa setelah pencabutan diperlukan jika R2 gagal.

Rollback layanan dengan menonaktifkan DOCUMENTS_ENABLED dan mengembalikan Worker sebelumnya. Pertahankan skema dan objek. Skrip rollback/005_documents.sql hanya untuk database sekali pakai karena menghapus digest dan tiket. Jalankan sebelum rollback 004. Uji lokal memeriksa versi lama serta pemasangan ulang.

## M14.5 · Migrasi 006_document_maintenance.sql

Sesudah 005, buat role mk_document_maintenance NOLOGIN NOBYPASSRLS terpisah dari mk_runtime. Jalankan 006 sebagai pemilik skema. Gunakan login TLS khusus yang hanya mewarisi mk_document_maintenance untuk tugas terjadwal. Jangan memberikan role itu ke login API. Fungsi SECURITY DEFINER memakai search_path tetap. Kedua tabel baru memakai RLS tanpa izin baca langsung untuk kedua role.

mk.document_budget menaikkan penghitung secara atomik per akun lalu sumber. mk.claim_document_cleanup mengunci hingga 25 versi dengan SKIP LOCKED, memeriksa lampiran, mencabut akses dan mencatat batas percobaan ulang sebelum transaksi selesai. mk.complete_document_cleanup mencatat penyelesaian sesudah penghapusan objek berhasil. Riwayat revisi tetap ada. Setiap siklus juga membersihkan hingga 500 penghitung dan 500 tiket kedaluwarsa.

Untuk rollback hentikan jadwal dan nonaktifkan API dokumen sebelum kembali ke Worker sebelumnya. Pertahankan tabel dan audit. Hanya pada database uji, jalankan rollback/006_document_maintenance.sql sebelum rollback 005. Pembalikan skema tidak mengembalikan objek yang dihapus.

## 007 · Fondasi katalog persisten M14.7

Terapkan 007_catalog.sql setelah 006 pada database uji. View mk.published_catalog membatasi hasil ke lowongan terbit yang waktu publikasinya sudah lewat dan kemitraannya aktif. Pemilik view harus dapat membaca organisasi. Peran mk_runtime hanya mendapat SELECT pada view, tanpa perlu membuka seluruh tabel organisasi. Kolom publik dipilih eksplisit dan tidak memuat URL sumber, anggota, lamaran atau data pelamar. Lowongan lewat tenggat tetap dapat dibaca dengan expired true. Pengiriman tetap memeriksa waktu dan kelayakan di transaksi terpisah.

catalogPage di apps/api/src/catalog-store.ts membaca halaman 1–50 baris dengan koneksi TLS dan transaksi read-only. Urutan mengikuti status kedaluwarsa, publikasi terbaru dan UUID naik. Nilai uang dipertahankan sebagai teks desimal. Kursor adalah UUID terakhir. Bila baris tidak lagi terlihat, mulai ulang dari awal. Snapshot konsisten per permintaan saja. Rollback 007 menghapus view tanpa menghapus data lowongan. Jalankan rollback sebelum membatalkan migrasi 003.

## 008 · Metadata katalog

Setelah 007, migrasi 008_catalog_metadata.sql menambahkan field dan skills serta memperluas view dengan URL khusus kanal redirect. Simpan hanya tautan pendaftaran publik. Layanan memeriksa ulang URL sebelum menampilkannya. Sumber waktu adalah PostgreSQL. Rollback 008 mengembalikan proyeksi 007 dan mempertahankan kolom untuk mencegah kehilangan metadata. Matikan mode persisten sebelum rollback.

## 009 · Penugasan perekrut

Setelah 008 jalankan 009_recruiters.sql di database uji. Fungsi mk.set_recruiter menerima UUID kampus, posisi, keanggotaan perekrut, versi yang dibaca, boolean pemberian akses dan alasan. Server tepercaya harus menetapkan app.user_id dan app.mfa secara lokal dalam transaksi berdasarkan sesi terverifikasi. Jangan menerima keduanya dari body atau memakai nilai lintas transaksi.

Fungsi mengunci posisi, memvalidasi hak admin, merekam perubahan pada mk.assignments dan mk.audit_events, lalu mengembalikan versi posisi baru. Pencabutan mengisi revoked_at. Periksa mk.recruits lagi pada tiap pembacaan kandidat. Hentikan penulisan sebelum rollback/009_recruiters.sql. Rollback hanya menghapus fungsi, sehingga penugasan dan audit tetap ada. Cabut dahulu akses yang harus dihentikan.

## 010 dan 011 · Pencarian dan portal

Jalankan 010_catalog_search.sql setelah 009 lalu 011_portals.sql. Pencarian menggunakan view publik, filter berparameter, peringkat deterministik dan pembacaan halaman dalam transaksi repeatable read. Antarhalaman tidak berbagi snapshot. Agregasi facet dan peringkat masih memindai himpunan publik. Ukur EXPLAIN ANALYZE sebelum pilot.

mk.staffing memisahkan tim seleksi dari data kandidat. Perubahan status akun, anggota, organisasi atau kemitraan dapat mencabut akses dan menghasilkan audit. Posisi terkait penugasan yang kehilangan kemitraan aktif ditangguhkan jika masih terbuka. Aktivasi ulang memerlukan tinjauan dan penugasan baru. Uji rollback dalam urutan 011 lalu 010 setelah mengembalikan aplikasi. Rollback mempertahankan audit, status dan pencabutan.

## 012 · Evaluasi identitas per kueri

012_identity_plan.sql membungkus pembacaan app.user_id dalam subkueri skalar pada self dan edit_self. PostgreSQL dapat menghitung identitas sekali per pernyataan. Pemeriksaan id dan status aktif tetap berlaku pada USING dan WITH CHECK. Batalkan 012 sebelum 011 untuk kembali ke ekspresi lama. Evaluasi indeks foreign key dengan beban pilot sebelum menambah biaya tulis.

## Migrasi 013

Setelah 012 jalankan 013_internal_requests.sql. Fungsi mk.internal_request memakai transaksi yang sama untuk mengunci operasi per aktor, memeriksa akses, memanggil mk.submit_internal atau mk.advance dan menyimpan hasil di mk.request_keys. Saat mundur, matikan INTERNAL_DEMO_ENABLED lalu jalankan rollback/013_internal_requests.sql sebelum rollback 012. Lamaran dan tanda terima tetap ada. staging/catalog_role.sql adalah langkah satu kali untuk database demo. Jangan berikan keanggotaan mk_runtime kepada pembaca.

## 015 · Pengingat akun

Sesudah 014, jalankan `packages/db/015_reminders.sql` sebagai pemilik skema di lingkungan terisolasi. Memakai tabel dan RLS 003, tanpa menulis ulang data lama. `mk.deliver_reminders()` memilih maksimal 100 baris dengan `FOR UPDATE SKIP LOCKED`, memeriksa ulang pemilik, tahap dan tenggat, serta menulis status dan notifikasi unik dalam satu transaksi. Runtime hanya untuk aktor aktif. Hanya login terpisah anggota `mk_document_maintenance` yang boleh memproses seluruh antrean tanpa aktor. Jangan beri role tersebut ke login HTTP. Trigger membatalkan jadwal lamaran saat arsip. Rollback: matikan penjadwal, hentikan akses fitur dan jalankan `packages/db/rollback/015_reminders.sql` sebelum rollback 014. Jadwal dan notifikasi yang ada dipertahankan.

## 016 · Privasi

Setelah 015, migrasi `packages/db/016_privacy.sql` menambah kolom nullable untuk format dan idempotensi, mempertahankan tanda terima lama serta RLS `my_privacy`. Runtime hanya mendapat akses baca format tambahan dan eksekusi fungsi terbatas, bukan tulis langsung. Fungsi mengambil pemilik dari mk.actor(), memerlukan konteks verifikasi transaksi, mengunci permintaan per pemilik dan mencatat audit atomik. Tidak ada pekerjaan penghapusan otomatis. Sebelum rollback, hentikan permintaan, cadangkan format dan kunci, lalu gunakan `packages/db/rollback/016_privacy.sql` sebelum rollback 015. Metadata baru hilang saat rollback; tanda terima dan audit tetap ada.

## 017–019 · Moderasi dan penerbitan

Sesudah 016, terapkan `017_report_resolution.sql`, `018_announcement_changes.sql`, lalu `019_partner_drafts.sql` sebagai pemilik skema pada lingkungan uji. Tidak ada tabel baru. RLS lama dipertahankan; fungsi SECURITY DEFINER dengan search_path tetap, eksekusi publik dicabut. 017 menyelesaikan laporan secara atomik dan membatasi hitungan, 018 mengubah atau menarik pengumuman tanpa menghapus catatan, 019 mengelola draf, penugasan pembuat dan tinjauan independen. Draf lama tanpa audit listing.create tidak otomatis masuk jalur 019. Uang saku deskriptif disimpan di benefits. Jangan memberikan hak maintenance kepada aplikasi.

Sebelum rollback, hentikan penulisan, cadangkan dan tinjau draf, keputusan, penugasan, tanda terima serta audit. Kembalikan kode lama lalu jalankan berkas `packages/db/rollback/` bernama sama, urutan 019 → 018 → 017. Fungsi dihapus, data dan status terakhir tidak dikembalikan otomatis. Pastikan posisi yang belum disetujui tidak diterbitkan saat pemulihan.

## M15.1 · Supabase demo, 25 Desember 2026

Migrasi 015–019 sudah diterapkan pada proyek sintetis lewat MCP. Versi berurutan: 20261225031202, 20261225031203, 20261225031220, 20261225031221, 20261225031222. Jangan ulangi migrasi. Jika pencatatan versi bertabrakan, periksa riwayat dan keberadaan fungsi sebelum mencoba lagi. Untuk proyek demo dengan role portal, jalankan `tools/audit-database.sql` secara baca saja. `migration_015_019_violations` harus kosong: sepuluh signature tersedia dengan SECURITY DEFINER dan search_path tetap, tanpa izin eksekusi anon/authenticated; login portal boleh menjalankan sembilan fungsi selain fungsi trigger. Ini bukan pengganti uji sesi. Rencana rollback per migrasi di atas tetap berlaku; tidak ada rollback remote yang dijalankan.

## D1 pribadi

Migrasi awal [0001_personal.sql](../packages/db/personal-d1/0001_personal.sql) membuat skema kosong. Periksa target dan status migrasi sebelum menjalankan `pnpm exec wrangler d1 migrations apply PERSONAL_DB --remote -c wrangler.public.jsonc`. Migrasi awal produksi sudah tercatat di d1_migrations. Data akademik dan tamu tidak berubah.

D1 tidak menyediakan RLS PostgreSQL. Batasi akses operator. Hanya Worker mengakses binding. Pernyataan SQL berparameter membatasi pembacaan dan perubahan berdasarkan digest sesi, host, masa berlaku dan pemilik. Update memeriksa revisi secara atomik. Penghapusan pemilik mencabut sesi, passkey dan kode lewat cascade. Tantangan, kode dan sesi kedaluwarsa dibersihkan saat autentikasi berikutnya. Data akun bertahan sampai dihapus. Riwayat pemulihan D1 mengikuti retensi paket Cloudflare. Untuk rollback, pulihkan Worker sebelumnya dan pertahankan tabel. Uji pemulihan salinan terpisah sebelum perubahan skema berikutnya.

Migrasi [0002_signin.sql](../packages/db/personal-d1/0002_signin.sql) sudah diterapkan. Tabel passwords memuat nama pengguna, email, salt dan verifier. google_users memetakan sub yang terverifikasi. Keduanya mengikuti penghapusan pemilik. Tabel dan data passkey lama dipertahankan. Gunakan rollback Worker tanpa menghapus tabel.

### Pemulihan akun pribadi

[Migrasi 0003](../packages/db/personal-d1/0003_email.sql) menambahkan verified_email dan email_links. Akun lama tetap dapat masuk, dengan status awal belum terverifikasi. Tautan hanya tersimpan sebagai digest dengan tujuan dan batas waktu. Perubahan sandi memicu penghapusan sesi, penautan yang belum selesai dan tautan email dalam transaksi yang sama. Verifikasi menghapus tautan terkait. Tidak ada akses langsung browser ke D1. Untuk rollback gunakan Worker sebelumnya dan pertahankan tabel agar status verifikasi tidak hilang.

### Identitas Clerk dan ringkasan

[0004](../packages/db/personal-d1/0004_clerk.sql) memetakan pasangan issuer dan subject ke satu pemilik unik. Pertukaran menulis digest token, tautan dan sesi dalam batch atomik. Token mentah tidak disimpan. Digest berumur 600 detik dibersihkan saat pertukaran berikutnya. [0005](../packages/db/personal-d1/0005_digest.sql) menyimpan waktu reservasi pengiriman terakhir per email terverifikasi melalui ID pemilik. UPSERT bersyarat mencegah dua permintaan bersamaan. Kedua migrasi bersifat tambahan dan telah diterapkan ke D1 publik. Penautan dan reservasi mengikuti penghapusan pemilik lewat cascade. Rollback dilakukan di Worker dengan mempertahankan tabel dan pemetaan.

## D1 pengujian Clerk

Binding PILOT_DB memakai database magangkuy-clerk-pilot tersendiri dengan migrasi 0001–0005. Tidak ada penyalinan akun dari produksi. Hanya aplikasi uji yang dapat mengakses binding ini. Simulasi surat tidak menyimpan data ke D1.

## Migrasi 0006 · Penerusan

[0006_routing.sql](../packages/db/personal-d1/0006_routing.sql) mengisi alias untuk pemilik lama dan membuatnya lewat trigger bagi pemilik baru. Kunci lokal unik acak 64 bit. Alamat Gmail dan status konfirmasi dipisahkan dari aktivasi. Tantangan berisi digest kode, Gmail, waktu dan jumlah percobaan. Tantangan kedaluwarsa tidak berlaku dan diganti saat meminta ulang. Penghapusan pemilik membersihkan kedua tabel secara cascade. Aturan Cloudflare yatim perlu dibersihkan oleh admin. Jangan menghapus tabel saat rollback Worker.

## Migrasi 0007 · Kuota AI

[0007_ai_daily.sql](../packages/db/personal-d1/0007_ai_daily.sql) menambah tabel agregat `ai_daily_usage(day,calls)` pada PERSONAL_DB. Setiap tanggal UTC memiliki satu baris. INSERT dengan ON CONFLICT bersyarat mencadangkan satu panggilan secara atomik. Tabel tidak menyimpan akun, IP, isi sumber atau jawaban. Hanya Worker yang mengakses D1 melalui binding. Tidak ada perubahan RLS PostgreSQL.

Untuk rilis yang disetujui, verifikasi target dan cadangan lalu jalankan `pnpm exec wrangler d1 migrations apply PERSONAL_DB --remote -c wrangler.public.jsonc`. [Uji SQLite](../tests/listing-ai.test.ts) memeriksa baris akun lama setelah migrasi. Rollback aplikasi cukup dengan mematikan mode chat. Biarkan tabel agar hitungan tidak hilang jika mode diaktifkan kembali.
