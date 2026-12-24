# Peta portal, database dan hak akses

24 Desember 2026 · Acuan F01–F18, terutama F14/F18. Diagram menggunakan Mermaid dan dapat dibaca langsung di GitHub. Nama tabel mengikuti migrasi SQL 001–014; diagram menyederhanakan kolom, bukan mengganti constraint SQL. Status layanan aktual ada di [HANDOFF](../HANDOFF.md).

## 1. Tiga tampilan, satu sistem akses

`/portal` membaca `GET /api/v1/me/access`. Peran berasal dari sesi Clerk yang diverifikasi server, sedangkan keanggotaan aktif berasal dari PostgreSQL. Menu tidak dapat ditentukan dari query string, pilihan pada halaman login, atau localStorage.

~~~mermaid
flowchart TD
    Visitor["Pengunjung"] --> Public["Katalog dan pengumuman publik"]
    Visitor --> Login["Masuk melalui Clerk"]
    Login --> API["API memverifikasi sesi"]
    API --> DB["Cari identitas dan membership aktif"]
    DB --> Role{"Peran aplikasi"}
    Role -->|student| Student["Portal siswa / mahasiswa"]
    Role -->|campus_admin| Campus["Portal admin kampus"]
    Role -->|company| Company["Portal perusahaan"]
    Role -->|belum ditetapkan| Pending["Informasi akses belum disetujui"]
    Student --> Own["Profil dan pengajuan milik sendiri"]
    Campus --> Scope{"Membership kampus aktif"}
    Scope -->|ya| Publish["Penerbitan dan penugasan perekrut"]
    Scope -->|tidak| Pending
    Company --> Member{"Membership recruiter aktif"}
    Member -->|ya| Assigned["Lowongan dan kandidat sesuai assignment"]
    Member -->|tidak| Pending
    Publish --> MFA["MFA terbaru wajib untuk tindakan admin"]
~~~

### Peta layar

| Peran | Halaman masuk portal | Tindakan utama | Batas yang terlihat |
|---|---|---|---|
| Pengunjung | `/jelajah`, `/pengumuman` | Membaca informasi publik | Tidak ada data kandidat atau formulir administrasi |
| Siswa / mahasiswa | `/portal` → `/ruang-kerja`, `/akun/mahasiswa` | Profil, kesiapan dokumen, pengajuan milik sendiri | Menu penerbitan/perekrut tidak tampil |
| Admin kampus | `/portal` → `/publikasi`, `/akun/kampus/{id}` | Pengumuman, lowongan titipan, daftar mitra, penugasan perekrut | Kampus harus aktif; MFA diperlukan untuk tindakan sensitif |
| Perusahaan | `/portal` → `/akun/mitra` | Posisi yang ditugaskan dan kandidat terkait | Tidak ada menu penerbitan kampus atau data seluruh mahasiswa |
| Peran belum ditetapkan | `/portal` | Penjelasan dan akses katalog publik | Tidak menganggap pendaftar pertama sebagai admin |

`/beranda`, `/lamaran`, `/dokumen`, `/kampus` dan `/mitra` lama masih mencakup alur contoh. **Menu peran sudah berbeda, tetapi seluruh alur lama belum diubah menjadi layanan akun persisten.** Portal tidak berpura-pura bahwa modul yang belum aktif sudah siap. Mengetik URL langsung bukan bukti memperoleh akses: setiap endpoint tetap memeriksa izin.

## 2. Matriks hak akses

Ini kebijakan akses produk. Kolom status membedakan kemampuan kode dari integrasi layanan nyata.

| Kemampuan | Pengunjung | Siswa | Admin kampus | Perusahaan | Status implementasi |
|---|---|---|---|---|---|
| Baca katalog terbit | Ya | Ya | Ya | Ya | API katalog persisten dan fixture tersedia |
| Baca pengumuman | Ya | Ya | Ya | Ya | API/DB 014; belum diaktifkan remote |
| Ubah profil sendiri | Tidak | Sendiri | Sendiri | Sendiri | API/DB + UI profil, flag akun |
| Bookmark, catatan, tracker pribadi | Tidak untuk akun | Sendiri | Tidak memperoleh data siswa | Tidak memperoleh data siswa | API personal tersedia; UI utama masih contoh per tab |
| Membuat pengumuman | Tidak | Tidak | Kampus aktif + MFA | Tidak | API/DB 014 + UI |
| Membuat mitra tanpa akun | Tidak | Tidak | Kampus aktif + MFA + alasan verifikasi | Tidak | API/DB 014 + UI; tidak membuat identitas perusahaan |
| Menerbitkan lowongan titipan | Tidak | Tidak | Kampus aktif + MFA; kanal redirect | Tidak | API/DB 014 + UI; menolak konflik kepentingan |
| Draf dan pengajuan lowongan oleh mitra | Tidak | Tidak melalui jalur mitra | Meninjau sesuai lingkup | Organisasi sendiri | Domain/UI simulasi; adapter tulis produksi belum lengkap |
| Pengajuan internal dengan CV | Tidak | Pemilik, consent dan versi siap | Bukan atas nama mahasiswa | Tidak | DB/kontrak tersedia; scanner dan UI pengiriman nyata belum lengkap |
| Membaca kandidat | Tidak | Pengajuan sendiri | Tidak otomatis memperoleh daftar/CV | Hanya assignment aktif | API/DB kandidat; layanan nyata masih ditutup |
| Mengubah hasil seleksi | Tidak | Menarik pengajuan sendiri sesuai aturan | Tidak otomatis bertindak sebagai perekrut | Kandidat posisi yang ditugaskan | DB/kontrak; UI produksi lengkap belum tersedia |
| Memberi/mencabut assignment | Tidak | Tidak | Kampus sendiri + MFA + alasan | Tidak | API/DB + UI akun |
| Menangguhkan anggota, moderasi laporan | Tidak | Melapor lowongan | Kampus sendiri, sesuai izin | Tidak | Domain/UI simulasi; adapter produksi belum lengkap |
| Mengangkat diri menjadi admin | Tidak | Tidak | Tidak | Tidak | Role/membership ditetapkan operator berwenang |
| Ekspor massal CV siswa | Tidak | Tidak | Tidak | Tidak | Bukan kemampuan produk |
| Baca catatan privat siswa lain | Tidak | Tidak | Tidak | Tidak | Ditolak oleh pemilik/RLS, bukan sekadar menu |

**Tiga lapis yang berbeda:**

1. Peran aplikasi Clerk: `student`, `campus_admin`, `company`, untuk identitas peran dan navigasi. Publikasi admin mensyaratkan klaim `campus_admin`.
2. Membership database: `student`, `recruiter`, `moderator`, `campus_admin`, dengan organisasi dan status. `company` pada aplikasi berpadanan dengan `recruiter` pada organisasi perusahaan. `moderator` adalah tanggung jawab internal, bukan peran aplikasi keempat yang dapat dipilih pengguna.
3. Assignment: memberi seorang membership recruiter akses ke **satu posisi**. Menjadi anggota perusahaan tidak otomatis membuka semua CV.

Satu orang dapat memiliki beberapa membership; portal saat ini memakai satu peran aplikasi utama. Pengalih peran ganda adalah tindak lanjut jika kebutuhan nyata muncul. Pedoman konfigurasi: [Clerk dan peran](CLERK-ROLES.md).

## 3. ERD identitas dan organisasi

~~~mermaid
erDiagram
    users ||--o{ identities : memiliki
    users ||--o{ memberships : bergabung
    organizations ||--o{ memberships : mencakup
    organizations ||--o{ programs : kampus
    memberships ||--o| student_profiles : membership_siswa
    programs o|--o{ student_profiles : prodi_opsional
    organizations ||--o{ partnerships : campus_id
    organizations ||--o{ partnerships : company_id

    users {
        uuid id PK
        text display_name
        text state
        text timezone
        integer version
    }
    identities {
        uuid id PK
        uuid user_id FK
        text issuer "unik bersama subject"
        text subject
    }
    organizations {
        uuid id PK
        text kind "university atau company"
        text name
        text slug UK
        text state
    }
    memberships {
        uuid id PK
        uuid user_id FK
        uuid org_id FK
        text role
        text state
        uuid approved_by FK
    }
    programs {
        uuid id PK
        uuid campus_id FK
        text code
        text name
    }
    student_profiles {
        uuid id PK
        uuid user_id FK
        uuid campus_id FK
        uuid program_id FK
    }
    partnerships {
        uuid id PK
        uuid campus_id FK
        uuid company_id FK
        text state
        uuid reviewed_by FK
        timestamptz expires_at
    }
~~~

- Satu `(issuer, subject)` Clerk dipetakan ke satu user internal; email bukan kunci relasi.
- `student_profiles` menunjuk membership siswa melalui FK gabungan; tidak bebas memindahkan mahasiswa ke kampus lain.
- `partnerships` menghubungkan kampus dan perusahaan, dengan verifikasi terpisah dari status organisasi.
- **Organisasi perusahaan boleh ada tanpa membership atau akun Clerk.** Inilah dasar lowongan titipan tanpa kewajiban akun mitra.

## 4. ERD publikasi, pengajuan dan dokumen

~~~mermaid
erDiagram
    partnerships ||--o{ listings : kampus_dan_perusahaan
    listings ||--o{ assignments : memberi_lingkup
    memberships ||--o{ assignments : recruiter
    users ||--o{ bookmarks : menyimpan
    listings ||--o{ bookmarks : diminati
    users ||--o{ applications : pemilik
    listings o|--o{ applications : internal_saja
    applications ||--o{ status_events : riwayat
    applications ||--o{ notes : catatan_privat
    users ||--o{ documents : pemilik
    documents ||--o{ document_versions : revisi
    applications ||--o{ attachments : melampirkan
    document_versions ||--o{ attachments : versi_terkunci
    listings ||--o{ reports : dilaporkan
    listings ||--o{ reviews : ditinjau
    organizations ||--o{ announcements : kampus
    users ||--o{ announcements : penulis
    users ||--o{ publication_requests : idempotensi
    organizations ||--o{ publication_requests : lingkup

    listings {
        uuid id PK
        uuid campus_id FK
        uuid company_id FK
        text title
        text channel "internal atau redirect"
        text state
        text source_url
        timestamptz closes_at
        integer version
    }
    applications {
        uuid id PK
        uuid owner_id FK
        uuid listing_id FK "nullable untuk eksternal"
        text kind
        text status
        text consent_version
        timestamptz consent_at
    }
    document_versions {
        uuid id PK
        uuid document_id FK
        uuid owner_id FK
        integer revision
        text scan_state
        text object_key "objek privat"
    }
    announcements {
        uuid id PK
        uuid campus_id FK
        uuid author_id FK
        text title
        text body
        timestamptz published_at
        timestamptz withdrawn_at
    }
    publication_requests {
        uuid actor_id PK,FK
        uuid request_key PK
        uuid campus_id FK
        jsonb payload
        uuid target_id "referensi logis lintas jenis"
    }
~~~

`publication_requests.target_id` merupakan referensi logis ke organisasi/lowongan/pengumuman, bukan FK tunggal. Lampiran memakai FK gabungan pemilik untuk mencegah berkas akun lain terpasang. Mengubah CV tidak mengubah versi yang sudah dikirim.

### Tabel operasional lainnya

| Tabel | Peran / relasi |
|---|---|
| `reminders` | Pemilik + lamaran atau bookmark; jadwal UTC dan zona asal |
| `notifications` | Kotak masuk pemilik, waktu baca |
| `outbox` | Pekerjaan pengiriman dengan deduplikasi, retry dan status |
| `request_keys` | Idempotensi operasi personal/dokumen/pengajuan; terpisah dari receipt publikasi |
| `audit_events` | Aktor, organisasi, tindakan, target, hasil dan alasan; akses operator terbatas |
| `privacy_requests` | Permintaan privasi pemilik dan status pemrosesan |
| `ai_usage` | Pemakaian/kuota impor; jalur manual tetap tersedia |
| `download_grants` | Tiket unduh berumur singkat terkait versi dan pemilik |
| `document_limits` | Batas penggunaan layanan dokumen |
| `document_cleanup` | Pekerjaan pembersihan objek untuk satu versi dokumen |

Skema sampai 014 memuat **30 tabel** `mk`; views/fungsi tidak dihitung sebagai tabel. Metadata berada di PostgreSQL, isi PDF berada di object storage privat, sesi/password dikelola Clerk. Kode Git bukan backup database atau file pengguna.

## 5. Alur mitra tanpa akun

~~~mermaid
sequenceDiagram
    actor Admin as Admin kampus
    participant UI as Form publikasi
    participant API as API Hono
    participant DB as PostgreSQL
    actor Student as Mahasiswa
    participant Partner as Form eksternal mitra
    Admin->>UI: Pilih kampus dan mitra
    opt Mitra belum tercatat
        UI->>API: Registrasi nama dan alasan verifikasi
        API->>DB: Periksa peran, MFA, membership
        DB->>DB: Organisasi + kemitraan + audit + receipt
        DB-->>UI: Mitra tersimpan tanpa akun
    end
    Admin->>UI: Isi lowongan, tautan HTTPS dan tenggat WIB
    UI->>API: POST publication + Idempotency-Key
    API->>DB: Validasi dan transaksi publish_campus
    DB->>DB: Periksa kampus, mitra, konflik kepentingan
    DB->>DB: Listing redirect + audit + receipt
    DB-->>UI: ID publikasi
    Student->>API: Baca katalog
    API-->>Student: Lowongan terbit dan tautan sumber
    Student->>Partner: Buka tautan dan daftar di mitra
    Note over Student,DB: Membuka tautan tidak otomatis mencatat lamaran atau mengirim CV
~~~

Retry identik mengembalikan receipt semula. Kunci sama dengan isi berbeda menghasilkan konflik. Mitra kemudian boleh meminta akun perekrut, tetapi akses harus disetujui dan ditugaskan secara eksplisit; tidak muncul otomatis dari kesamaan nama perusahaan.

## 6. Alur publikasi dan pengumuman

~~~mermaid
flowchart LR
    Admin["Admin kampus + MFA"] --> Form["Judul, isi, alasan"]
    Form --> Check["Validasi server dan lingkup"]
    Check --> Transaction["Simpan pengumuman + audit + receipt"]
    Transaction --> View["View publik tanpa identitas penulis/alasan"]
    View --> Page["Halaman pengumuman"]
    Transaction --> Withdraw["Penarikan oleh operator"]
    Withdraw --> Hidden["withdrawn_at terisi: tidak tampil publik"]
~~~

Implementasi 014 tambah-saja melalui UI. Penarikan darurat memakai operator database dan audit; **UI sunting, pratinjau, jadwal terbit dan penarikan belum tersedia**. Itu prioritas pengembangan berikut, bukan perilaku yang boleh diasumsikan.

## 7. Alur lamaran dan privasi

~~~mermaid
flowchart TD
    Listing["Lowongan"] --> Save["Bookmark: minat saja"]
    Listing --> Channel{"Kanal"}
    Channel -->|redirect| External["Daftar di situs mitra"]
    External --> Record["Mahasiswa mencatat status secara manual"]
    Channel -->|internal| Consent["Tinjau penerima, profil dan versi CV"]
    Consent --> Ready{"Consent dan dokumen siap"}
    Ready -->|ya| Submit["Transaksi pengajuan + event + outbox"]
    Ready -->|tidak| Stop["Tidak ada kiriman"]
    Submit --> Assigned["Perekrut dengan assignment aktif"]
    Assigned --> History["Perubahan seleksi dalam riwayat resmi"]
    Record --> Private["Riwayat pribadi milik mahasiswa"]
    Save --> Private
    Notes["Catatan privat"] --> Private
~~~

Pengiriman internal lengkap masih menunggu scanner, sesi nyata dan integrasi UI. Diagram menjelaskan kontrak domain, bukan bukti bahwa kanal tersebut sudah diaktifkan di staging.

## 8. Pemeriksaan pada setiap permintaan

~~~mermaid
flowchart TD
    Request["Permintaan browser"] --> Token{"Sesi valid"}
    Token -->|tidak| Unauthorized["401"]
    Token -->|ya| Identity["Resolve issuer dan subject"]
    Identity --> Scope{"Pemilik / membership / assignment"}
    Scope -->|tidak| Forbidden["403 atau 404"]
    Scope -->|ya| Sensitive{"Operasi admin"}
    Sensitive -->|ya| MFA{"MFA terbaru dan klaim yang diperlukan"}
    MFA -->|tidak| Forbidden
    MFA -->|ya| Transaction["Transaksi dan konteks lokal"]
    Sensitive -->|tidak| Transaction
    Transaction --> RLS["Role runtime terbatas + RLS / fungsi berizin"]
    RLS --> Output["DTO eksplisit, private no-store"]
~~~

Tidak semua operasi memerlukan role Clerk yang sama: publikasi memerlukan klaim admin **dan** membership, sedangkan API personal memakai pemilik, dan API kandidat memakai membership/assignment database. Menghapus menu bukan pencabutan izin; mencabut membership/assignment adalah sumber pencabutan akses.

## 9. Rekomendasi pengembangan berurutan

| Urutan | Rekomendasi | Mengapa / bukti selesai |
|---|---|---|
| 1 | Tutup siklus publikasi admin: pratinjau, sunting berversi, tutup lowongan, tarik pengumuman | Kesalahan informasi bisa diperbaiki tanpa SQL manual; audit dan konflik versi teruji |
| 2 | Buktikan login → profil → bookmark/tracker persisten pada dua perangkat | Nilai utama pengguna; menutup risiko hilangnya data tab. Uji akun B tidak membaca akun A |
| 3 | Lengkapi onboarding role dan membership oleh pengelola | Peran jelas, daftar persetujuan dan pencabutan; tidak bergantung perubahan manual tersebar |
| 4 | Pilot lowongan redirect dan pengumuman terlebih dahulu | Mitra tidak perlu akun; berguna sebelum sistem CV/perekrutan internal siap |
| 5 | Aktifkan dokumen privat dan pengajuan internal setelah scanner/consent/restore teruji | Hindari membuka akses CV hanya karena tampilan login sudah jadi |
| 6 | Rekrutmen perusahaan: draf → tinjauan → kandidat terpilih → status resmi | Selesaikan adapter produksi dan audit perubahan; tidak boleh meninjau draf sendiri |
| 7 | Pengingat server dan ringkasan kampus yang menjaga privasi | Pengingat bertahan saat browser tutup; agregat kelompok kecil disembunyikan |
| 8 | Baru evaluasi integrasi akademik dan AI | Logbook, dosen, SKS perlu kebijakan kampus; AI opsional, bukan pemutus seleksi |

Pertahankan React/Vite/Hono/PostgreSQL dan satu deployment API utama. Tidak perlu menambah microservices, sistem role kedua atau mesin rekomendasi sebelum alur dasar persisten terbukti. Ukur penggunaan nyata sebelum menambah fitur.

## Referensi

- [SQL dan rollback](DATABASE.md), [kontrak API](API.md), [SRS](SRS.md), [QA](QA.md).
- [Konfigurasi role Clerk](CLERK-ROLES.md), [pindah komputer](DEVELOPMENT-TRANSFER.md).
- [Kesiapan produksi](PRODUCTION-READINESS.md) dan [operasi](OPERATIONS.md).
