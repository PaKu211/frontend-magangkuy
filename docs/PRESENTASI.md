# Magangkuy · Panduan final akademik

[Mulai presentasi](https://magangkuy-staging.mlar.workers.dev/presentasi.html) · [PDF 8 slide](Magangkuy.pdf) · [Aplikasi](https://magangkuy-staging.mlar.workers.dev/beranda) · [Kode sumber](https://github.com/PaKu211/frontend-magangkuy)

**Pertanyaan proyek:** bagaimana mahasiswa bisa membandingkan peluang dan melacak proses seleksi tanpa kehilangan riwayat atau membagikan catatan pribadi? Magangkuy memisahkan tindakan menyimpan, menyiapkan dan mengirim. Satu katalog dapat menghasilkan banyak simpanan tanpa menghasilkan satu lamaran pun.

## 1. Persiapan sebelum kelas

Buka tautan presentasi di tab baru. Coba jaringan proyektor dan simpan PDF secara lokal. Jangan menggunakan CV atau identitas asli. Pertahankan tab yang sama untuk semua peran simulasi. Tombol Kembali mengembalikan tampilan sebelumnya; muat ulang mempertahankan simulasi selama sesi tab masih ada. Untuk mengulang dari awal gunakan jendela privat baru. Jika Wi-Fi bermasalah, gunakan prosedur lokal di bagian 8.

## 2. Tur enam menit

| Waktu | Aksi presenter | Apa yang perlu diperhatikan |
|---|---|---|
| 0:00–0:45 | Buka `/jelajah`, pilih lowongan terbuka, simpan, lalu `/tersimpan` | Simpanan belum dihitung sebagai pengiriman. Katalog cloud berisi 24 posisi sintetis, halaman pertama 18. |
| 0:45–1:45 | Saat `/lamaran` masih kosong, pilih **Coba 5 contoh lamaran**. Buka satu posisi, periksa riwayat, kembali ke `/beranda`. | Ringkasan mengikuti data tab. Peluang eksternal bisa dicatat tanpa akun mitra. |
| 1:45–2:30 | `/dokumen` → **Tambah CV** → **Gunakan PDF contoh**. Buka `/notifikasi` untuk menunjukkan jadwal. | Ini versi simulasi, tidak diunggah ke penyimpanan privat. |
| 2:30–3:30 | `/simulasi-internal` → **Lihat & lamar**, pilih versi CV dan centang persetujuan. Ubah versi, lalu setujui lagi dan pilih **Kirim simulasi**. | Perubahan lampiran membatalkan persetujuan lama. Tidak ada pengiriman ke perusahaan. |
| 3:30–4:30 | `/mitra` → **Kandidat** → **Detail**, tunjukkan pilihan tahap. Dari daftar posisi buat draf, simpan, lalu **Ajukan ke kampus**. | Perekrut mengusulkan; yang menyetujui adalah kampus. |
| 4:30–5:15 | `/simulasi-internal` → **Laporkan lowongan**, isi alasan fiktif. Buka `/kampus` → **Pengaduan**. | Laporan dan penarikan lowongan adalah keputusan berbeda. |
| 5:15–6:00 | Kembali ke slide arsitektur dan database. Jelaskan cara melindungi catatan dan lampiran. | Bedakan bukti demo publik, integrasi lokal dan pekerjaan produksi. |

![Katalog Magangkuy pada desktop](screens/live-catalog-1440.png)

**Galeri cadangan:** [dasbor](screens/dashboard-1440.png) · [tracker](screens/tracker-1440.png) · [dokumen](screens/documents-1440.png) · [pengingat](screens/notifications-1440.png) · [mitra](screens/partner-1440.png) · [kandidat](screens/candidates-1440.png) · [kampus](screens/campus-1440.png). Tangkapan layar mendokumentasikan iterasi terdahulu; data dan susunan terbaru dapat berbeda.

## 3. Pengguna, izin dan batas

| Pelaku | Tugas | Batas di jalur akun |
|---|---|---|
| Pengunjung | Cari, saring dan baca detail publik | Tidak dapat membaca data personal. |
| Mahasiswa | Profil, bookmark, lamaran, catatan, pengingat, berkas, pengaduan, ekspor dan permintaan penghapusan | Hanya miliknya. Ekspor memerlukan verifikasi baru; permintaan hapus bukan pemusnahan otomatis. |
| Perekrut | Draf dan pengajuan lowongan, peninjauan kandidat, keputusan seleksi | Terikat organisasi aktif, kemitraan dan penugasan. Tanpa catatan privat dan tanpa persetujuan mandiri. |
| Admin kampus | Verifikasi mitra, moderasi, penugasan perekrut, publikasi, laporan, statistik | MFA, keanggotaan aktif, batas kampus, konflik kepentingan dan ambang kelompok kecil. |
| Pekerja terjadwal | Pengingat jatuh tempo dan pembersihan dokumen sesuai kebijakan | Bukan peran pengguna. Login database terpisah; tidak diaktifkan di demo. |

**Simulasi bukan autentikasi.** Berpindah `/mitra` ke `/kampus` dalam satu tab berguna untuk demonstrasi, bukan pemberian hak admin. Jalur akun seperti `/portal`, `/publikasi` dan `/akun/...` bukan bagian tur publik. [Matriks lengkap dan diagram portal](PORTAL-BLUEPRINT.md) · [Klaim Clerk](CLERK-ROLES.md).

## 4. Arsitektur dan aliran data

~~~mermaid
flowchart TB
  subgraph publicDemo[Demo akademik]
    UI[React + Vite] -->|Simulasi satu tab| Tab[(sessionStorage)]
    UI -->|GET katalog| Edge[Cloudflare Worker · Hono]
    Edge -->|RPC HTTPS terbatas| Catalog[(Supabase · katalog sintetis)]
  end
  subgraph privateTest[Integrasi privat · diuji lokal]
    User[Klien akun] -->|JWT| API[Hono · validasi dan otorisasi]
    API -->|Verifikasi tanda tangan| JWKS[Kunci publik uji]
    API --> Proxy[Hyperdrive lokal]
    Proxy -->|TLS| DB[(PostgreSQL · RLS)]
    API --> Files[(Objek privat · R2 emulasi)]
    API -->|Soket Unix| AV[ClamAV]
  end
~~~

| Lapisan | Berkas penting | Tanggung jawab |
|---|---|---|
| Antarmuka | `apps/web/src/main.tsx`, `home.tsx`, `tracker.tsx`, `partner.tsx` | Navigasi, pencarian, perubahan tahap, portal simulasi. |
| Kontrak | `packages/contracts` | Bentuk data, validasi, transisi dan aturan bersama. |
| Demo | `apps/api/src/staging.ts`, `wrangler.staging.jsonc` | Hanya health dan katalog. Data sintetis dari RPC; preview cabang memakai 18 fixture tanpa database. |
| API privat | `apps/api/src/app.ts`, `session.ts`, `database.ts` | Verifikasi sesi, cakupan, transaksi dan transport DB. |
| Dokumen | `apps/api/src/documents.ts`, `document-store.ts`, `apps/api/scanner.ts` | Reservasi, upload satu kali, karantina, pemeriksaan dan tiket. |
| Persistensi | `packages/db`, `packages/db/rollback` | Migrasi inti, RLS, trigger, fungsi dan pemulihan. |
| Operasi | `.github/workflows/magangkuy.yml`, `tools` | Pemeriksaan CI, audit baca saja, pengujian dan estimasi biaya. |

## 5. Skema dan keputusan data

[Kamus 30 tabel, tipe kolom, PK, FK, UNIQUE dan lima diagram](SCHEMA.md) · [Arti setiap tabel](DATABASE-GUIDE.md) · [Spesifikasi, migrasi dan rollback](DATABASE.md).

~~~mermaid
erDiagram
    USERS ||--o{ BOOKMARKS : menyimpan
    LISTINGS ||--o{ BOOKMARKS : dipilih
    USERS ||--o{ APPLICATIONS : memiliki
    LISTINGS o|--o{ APPLICATIONS : sumber
    APPLICATIONS ||--o{ STATUS_EVENTS : mencatat
    APPLICATIONS ||--o{ NOTES : memuat
    APPLICATIONS ||--o{ ATTACHMENTS : menyertakan
    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : memversikan
    DOCUMENT_VERSIONS ||--o{ ATTACHMENTS : dirujuk
~~~

Ini model konseptual, bukan seluruh FK. Lamaran eksternal tidak memerlukan posisi katalog. CV adalah dokumen logis, isinya memiliki revisi, dan lampiran mengunci revisi yang disetujui. File tidak disimpan sebagai kolom PDF di PostgreSQL. Kewenangan berasal dari hubungan akun, organisasi, kemitraan dan penugasan, bukan dari URL.

## 6. Urutan proses dan kegagalan

~~~mermaid
sequenceDiagram
    participant P as Perusahaan
    participant K as Kampus
    participant M as Mahasiswa
    P->>K: Draf diajukan beserta versi
    alt Perlu koreksi
      K-->>P: Kembalikan dengan alasan
    else Layak terbit
      K-->>M: Terbit di katalog
      M->>P: Lamaran dengan persetujuan dan versi CV
      P-->>M: Pembaruan tahap oleh perekrut yang ditugaskan
    end
~~~

~~~mermaid
flowchart LR
  PDF[PDF maksimal 5 MiB] --> Q[Karantina]
  Q --> C{Validasi dan scan}
  C -->|Bersih| R[Siap]
  C -->|Rusak, terdeteksi atau gagal| B[Diblokir]
  R --> T[Tiket terbatas]
  T -->|Hak, waktu dan digest sesuai| D[Unduhan satu kali]
~~~

Jalur privat memeriksa versi sebelum perubahan dan memakai kunci idempotensi untuk operasi yang dapat diulang. Konflik versi mengharuskan pemuatan ulang. Simulasi mahasiswa tidak menghubungi mesin ClamAV nyata. [Rincian keamanan dan operasi](OPERATIONS.md).

## 7. API, kualitas dan penilaian

| Pemeriksaan | Hasil yang diharapkan |
|---|---|
| `GET /api/v1/health` | HTTP 200 dan status `ok` |
| `GET /api/v1/listings?limit=18` | Daftar, total dan kursor bila ada halaman selanjutnya |
| `GET /api/v1/listings/{id}` | Detail publik sesuai ID |
| `GET /api/v1/documents` pada demo | HTTP 404; tidak ada rute privat |
| `POST /api/v1/me` pada demo | HTTP 405; perubahan tidak diizinkan |

[Kontrak lengkap](API.md) • [Kebutuhan F01–F18 dan N01–N08](SRS.md) • [Bukti dan prosedur pengujian](QA.md). Bukti kualitas meliputi navigasi keyboard, axe, matriks browser, anggaran JS dan CLS, dua sesi sintetis, pengulangan permintaan, TLS, isolasi akun, restore dan rollback. Tes laboratorium bukan ukuran pengguna produksi.

## 8. Menjalankan, memulihkan dan mengembangkan

Gunakan Node 24 dan pnpm 11.8.0. Sebelum presentasi, dari root repositori jalankan `pnpm install --frozen-lockfile`, lalu `pnpm build:demo`. Untuk cadangan tanpa akses internet setelah instalasi, jalankan `pnpm exec vite preview apps/web --host 127.0.0.1 --port 4173 --strictPort` dan buka `http://127.0.0.1:4173/presentasi.html`. Tanpa kredensial dan flag akun, bridge lokal memakai fixture. Bila nama posisi berbeda gunakan satu lowongan yang masih terbuka. Jangan buka berkas HTML langsung lewat file manager untuk demo aplikasi.

Untuk pengembangan gunakan `pnpm dev`. `pnpm check` memerlukan browser Playwright. `pnpm test:postgres` memerlukan utilitas PostgreSQL, Bash dan OpenSSL; runner membuat klaster sementara. `node tools/check-demo.mjs` memeriksa staging setelah deploy. Jangan menjalankan migrasi ulang pada demo yang sudah berisi data.

~~~mermaid
flowchart LR
  PR[Pull request] --> Checks[GitHub Actions]
  PR --> Preview[Preview fixture]
  Checks --> Merge[Merge ke main]
  Preview --> Merge
  Merge --> Build[Cloudflare Builds]
  Build --> ReadOnly[Demo publik baca saja]
~~~

Rilis hanya untuk evaluasi akademik. Jika ada akses privat yang tidak semestinya, tutup endpoint publik, hentikan pengujian, simpan bukti tanpa data sensitif dan pulihkan versi staging sebelumnya. Jangan mereset database. [Operasi](OPERATIONS.md) · [Status praproduksi](PRODUCTION-READINESS.md).

## 9. Pertanyaan yang mungkin diajukan dosen

- **Mengapa tidak memakai spreadsheet saja?** Aplikasi memisahkan simpanan, pengiriman, pengingat dan bukti perubahan, serta mengaitkan versi dokumen tertentu dengan satu lamaran.
- **Apakah data teman dapat dilihat?** Demo tidak mengakses akun mahasiswa. Pada jalur privat, backend memeriksa sesi dan penugasan; RLS membatasi baris. Pengujian lintas akun dilakukan dengan data sintetis.
- **Apakah AI wajib?** Tidak. Input manual tetap tersedia. Hasil ekstraksi teks perlu diperiksa pengguna.
- **Mengapa belum untuk produksi?** Sesi Clerk riil, koneksi privat jarak jauh, pengelolaan berkas, observabilitas dan kebijakan institusi belum seluruhnya dibuktikan atau disahkan.

## 10. Pustaka proyek

[Indeks](../MAGANGKUY.md) · [PRD](PRD.md) · [Desain](../DESIGN.md) · [Arsitektur dan ADR](ARCHITECTURE.md) · [Alternatif Azure](AZURE.md) · [Roadmap](ROADMAP.md) · [Panduan pindah komputer](DEVELOPMENT-TRANSFER.md) · [Buku pembelajaran](handbook/README.mdx) · [Serah terima](../HANDOFF.md).
