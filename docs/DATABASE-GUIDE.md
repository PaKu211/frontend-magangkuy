# Memahami database Magangkuy

Panduan untuk pengembang baru dan pengelola kampus. Untuk kolom, batasan dan urutan migrasi, gunakan [spesifikasi database](DATABASE.md). Untuk status layanan yang sudah diperiksa, gunakan [kesiapan produksi](PRODUCTION-READINESS.md).

## Gambaran dalam satu menit

**PostgreSQL menyimpan catatan terstruktur. Storage menyimpan berkas PDF. Clerk direncanakan mengelola login.** Ketiganya memiliki tugas berbeda.

Bayangkan lemari arsip kampus. Tabel `documents` adalah nama map; `document_versions` adalah daftar revisi isi map; berkas sebenarnya berada di lemari privat Supabase Storage. Tabel `attachments` mencatat revisi mana yang secara khusus dibagikan untuk suatu lamaran. Mengganti CV hari ini tidak mengganti CV pada lamaran kemarin.

Skema `mk` adalah ruang khusus data aplikasi di PostgreSQL. Nama tabel memakai bahasa Inggris agar konsisten dengan kode. Berikut arti seluruh 30 tabel setelah migrasi 019. Lihat [kamus kolom dan relasi](SCHEMA.md).

## 1. Akun dan lingkungan kampus

| Tabel | Arti sederhana | Contoh hubungan dan batas |
|---|---|---|
| `users` | Akun internal aplikasi | Nama tampilan, zona waktu dan status. Bukan tempat menyimpan password |
| `identities` | Penghubung login dengan akun | Pasangan penerbit dan ID pengguna dari penyedia login dipetakan ke `users` |
| `organizations` | Kampus dan perusahaan | Jenis organisasi membedakan kewenangan |
| `memberships` | Keanggotaan dan peran | Seorang pengguna dapat memiliki peran tertentu pada organisasi tertentu |
| `programs` | Program studi | Selalu milik satu kampus |
| `student_profiles` | Profil mahasiswa dalam kampus | Program studi harus berasal dari kampus yang sama |
| `partnerships` | Hubungan kerja sama kampus–perusahaan | Status aktif perusahaan saja tidak berarti kerja sama sudah disetujui |

**Login tidak otomatis memberikan peran admin.** Backend memeriksa keanggotaan pada database, bukan mempercayai pilihan di browser.

## 2. Peluang dan perjalanan lamaran

| Tabel | Arti sederhana | Contoh hubungan dan batas |
|---|---|---|
| `listings` | Lowongan | Draf tidak boleh muncul di katalog publik |
| `assignments` | Penugasan perekrut | Membatasi perekrut ke posisi tertentu; pencabutan menutup akses berikutnya |
| `bookmarks` | Pilihan yang disimpan | Bukan pengajuan dan tidak mengirim CV |
| `applications` | Lamaran internal atau catatan eksternal | Pemilik, status, cuplikan judul/perusahaan dan persetujuan sesuai sumber |
| `status_events` | Riwayat perubahan status | Peristiwa baru ditambahkan; riwayat lama tidak ditulis ulang |
| `notes` | Catatan privat mahasiswa | Tidak menjadi bagian dari data kandidat untuk perusahaan |
| `announcements` | Pengumuman kampus | Versi dan waktu penarikan membedakan ralat dari penghapusan |
| `publication_requests` | Tanda terima publikasi | Mencegah penerbitan ganda saat permintaan diulang |
| `reports` | Pengaduan lowongan | Identitas pelapor tidak dibagikan kepada mitra |
| `reviews` | Keputusan moderasi | Mengikat keputusan dengan versi lowongan yang ditinjau |

**Arsip bukan penarikan.** Mengarsipkan menyembunyikan catatan dari daftar aktif. Menarik lamaran adalah tindakan bisnis berbeda dengan perubahan status dan akses lampiran.

## 3. Berkas privat

| Tabel | Arti sederhana | Contoh hubungan dan batas |
|---|---|---|
| `documents` | Kelompok dokumen | Misalnya satu CV milik mahasiswa |
| `document_versions` | Revisi dokumen | Ukuran, lokasi objek, hasil pindai dan digest pemeriksaan integritas |
| `attachments` | Dokumen yang dibagikan | Mengacu ke versi tertentu, bukan selalu versi terbaru |
| `download_grants` | Tiket unduhan | Izin singkat sekali pakai; bukan URL publik permanen |
| `document_limits` | Penghitung penggunaan | Membatasi akun dan sumber permintaan agar tidak memenuhi layanan |
| `document_cleanup` | Antrean pembersihan | Penghapusan yang gagal dapat dicoba kembali tanpa membuka akses |

Status berkas: `quarantine` berarti belum aman digunakan; `ready` berarti sudah lolos; `blocked` berarti tidak boleh diakses; `purged` berarti sudah dipensiunkan sesuai alur. Bucket privat saja belum membuktikan pemindaian berjalan.

## 4. Pengingat dan operasi

| Tabel | Arti sederhana | Contoh hubungan dan batas |
|---|---|---|
| `reminders` | Jadwal pengingat | Satu target: lamaran atau bookmark |
| `notifications` | Pesan dalam aplikasi | Kunci kejadian mencegah duplikasi |
| `outbox` | Antrean pekerjaan setelah transaksi | Menjaga pekerjaan tidak hilang ketika pengiriman terganggu |
| `request_keys` | Bukti pengulangan permintaan | Tombol yang diklik ulang tidak membuat pengajuan baru |
| `ai_usage` | Penghitung kuota bantuan AI | Tidak perlu menyimpan teks pribadi untuk menghitung penggunaan |
| `audit_events` | Jejak keputusan penting | Siapa melakukan tindakan apa; bukan salinan CV atau isi catatan |
| `privacy_requests` | Permintaan ekspor/penghapusan | Tabel sudah ada; alur layanan lengkap masih perlu diimplementasikan |

Keberadaan tabel **tidak berarti fitur sudah tersedia bagi pengguna**. Pengingat server, ekspor dan penghapusan masih memiliki pekerjaan integrasi.

## Bagaimana akses dibatasi?

- **RLS** adalah aturan PostgreSQL yang menyaring baris menurut pemilik atau kewenangan. Tanpa konteks pengguna yang benar, akses harus ditolak.
- **Role database** adalah identitas teknis koneksi. `mk_runtime` menjalankan aplikasi, `mk_document_maintenance` menjalankan pembersihan, dan `mk_catalog_demo` adalah pembaca demo. Akun teknis aplikasi tidak boleh menjadi pemilik tabel.
- **Fungsi terbatas** adalah pintu operasi tertentu, misalnya mengirim lamaran. Beberapa tabel operasional sengaja tidak mempunyai kebijakan baca langsung. Jangan menambahkan kebijakan “semua orang boleh” untuk menghilangkan peringatan dashboard.
- **Transaksi** membuat serangkaian perubahan berhasil bersama atau batal bersama. Lamaran, riwayat, lampiran dan antrean notifikasi harus konsisten.
- **Versi** mencegah dua sesi saling menimpa. `If-Match` menyatakan versi yang dilihat pengguna; versi lama ditolak dan UI meminta tinjauan.

~~~mermaid
flowchart LR
  A[Browser mahasiswa] --> B[API memverifikasi sesi]
  B --> C[Pemetaan akun dan transaksi]
  C --> D[Aturan RLS dan fungsi terbatas]
  D --> E[Data milik pengguna]
  B --> F[Tiket dokumen]
  F --> G[Storage privat]
~~~

Browser tidak boleh diberi koneksi PostgreSQL atau kunci istimewa Storage. Parameter konteks pengguna hanya dipasang backend setelah sesi diverifikasi, dan berlaku lokal pada transaksi.

## Koneksi yang digunakan saat ini

Demo publik: browser → Worker katalog → RPC HTTPS terbatas → 24 lowongan sintetis. RPC tersebut memang dapat dipanggil anonim dan **bukan desain untuk data mahasiswa**.

Jalur personal yang disiapkan: browser → API lengkap → sesi terverifikasi → koneksi PostgreSQL TLS berhak minimum. Audit menemukan login `mk_portal_backend` mewarisi `mk_runtime`, tetapi Worker demo tidak memiliki binding koneksi personal. Adanya login tersebut belum membuktikan koneksi aplikasi berhasil.

## Membaca laporan kesehatan dengan benar

Pada audit terdapat 23 foreign key tanpa indeks khusus dan 17 indeks belum dipakai. Keduanya adalah petunjuk pengukuran, bukan instruksi menghapus atau menambah indeks otomatis. Data demo hanya 25 posisi; rencana kueri pada data sekecil itu belum mewakili kampus.

Dua peringatan optimasi RLS masih muncul, tetapi ekspresi `users.self` dan `users.edit_self` yang dibaca sudah memakai subkueri `SELECT` sesuai migrasi 012. Pertahankan aturan akses; ukur dengan role aplikasi pada beban representatif sebelum mengubahnya.

## Cara memeriksa tanpa mengubah data

Jalankan [audit-database.sql](../tools/audit-database.sql) melalui koneksi pengelola yang berizin. Hasil berisi metadata, role, batas bucket dan hitungan; tidak memuat nama mahasiswa, isi dokumen atau nilai rahasia. Jangan memberi hak tambahan kepada aplikasi agar dapat menjalankan audit pengelola.

Untuk uji perubahan, gunakan `pnpm test:postgres` pada klaster sementara. Jangan mengarahkan tes ke database kampus. Untuk pemulihan, ikuti [runbook operasi](OPERATIONS.md): cadangan database dan objek harus dipulihkan bersama, dicocokkan, lalu diuji dengan dua akun.
