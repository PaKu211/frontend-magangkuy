# Urutan implementasi dan batas rilis

## Katalog publik aktif

[Produksi publik](PRODUCTION-READINESS.md) sudah terpisah dari lingkungan akun. Gunakan `pnpm build:public` dan `wrangler.public.jsonc`. Domain magangkuy.xyz sudah melayani katalog. Prioritas berikutnya adalah menuntaskan koneksi Google OAuth di Clerk Production, penerusan email dan rotasi kunci Keenable sesuai [panduan setup](SETUP.md). Lanjutkan [pengujian rilis](QA.md) setiap kali sumber atau integrasi AI berubah.

## F10 · Pengingat lanjutan dan kalender pribadi

Notifikasi yang belum dibaca dapat dijadwalkan lagi dengan posisi dan jenis yang sama. Ekspor lokal pengingat terpilih tersedia di kode pada halaman Notifikasi. Lihat [uji kalender](QA.md#t10--ekspor-pengingat-ke-kalender). Verifikasi impor pada aplikasi kalender ponsel sebelum mengumumkan dukungan perangkat tertentu.

## M18 · Perjalanan mahasiswa (berjalan)

**Target verifikasi akun** — Mahasiswa yang sesinya berakhir bisa kembali ke posisi yang sama, melihat simpanannya, lalu mencatat lamaran eksternal secara sengaja. Akun lain di perangkat yang sama harus tetap bersih.

M18.3 dan M18.4 tersedia di kode lokal. Lihat [uji regresi](QA.md) dan [integrasi kurasi opsional](../README.md#kurasi-lowongan-dengan-keenable). Langkah selanjutnya adalah verifikasi dua akun di lingkungan terisolasi.

### Hasil tinjauan pada `0c51665`

- PR #24 sudah digabung ke `main` pada salinan lokal. Bukti [staging](PRODUCTION-READINESS.md) terakhir untuk perjalanan mahasiswa mencakup M18.1. Belum ada bukti rilis M18.2 di sana.
- `apps/web/src/listing-route.ts` membangun ulang URL dari UUID. `workspace.tsx` memakai fungsi itu untuk masuk ulang. Di `auth.tsx`, tujuan ke ruang kerja bergantung pada mode build `account`. Mengaktifkan ruang kerja saja tidak memilih mode tersebut.
- [Uji M18.2](QA.md#m182--pertahankan-lowongan-setelah-sesi-berakhir) berhenti di URL masuk. Karena itu, regresi setelah autentikasi masih bisa lolos. Uji dua akun M17.3 mendahului perubahan ini.
- Katalog, ruang akun dan Relay memiliki penyimpanan berbeda. Pertahankan persiapan tab, bookmark akun, sematan perbandingan dan riwayat lamaran sebagai tindakan terpisah. Jalur manual tetap tersedia tanpa model.

### Urutan kerja yang diusulkan

Satu PR per perubahan yang dapat diuji. ID merujuk ke [SRS](SRS.md) dan [matriks QA](QA.md). Nomor setelah M18.4 adalah usulan.

| Prioritas | Paket dan dependensi | Kriteria selesai |
|---|---|---|
| P0 · M18.3 | Web dan QA · F01/F04, T01/T04. Implementasi lokal mencakup tujuan kembali dalam mode akun dan perpindahan masuk ↔ daftar. | UUID valid kembali ke posisi semula. Batal masuk mempertahankan detail. Tujuan lintas origin ditolak. ID rusak kembali ke ruang kerja tanpa pilihan. Parameter tambahan dan fragmen hilang. Posisi yang sudah tutup tidak bisa dilamar. Uji keyboard di 320 dan 768 px. |
| P0 · M18.4 | Web dan API · F05/F06, T05/T06. Implementasi lokal mencakup klik ganda, kegagalan jaringan, hitungan dan navigasi kembali. | Klik ganda menghasilkan satu bookmark. Saat jaringan gagal, status dan jumlah kembali konsisten. Coba lagi lalu muat ulang. Filter dan posisi gulir pulih. Tidak ada lamaran baru atau kiriman ke mitra. |
| P0 · Verifikasi M18 | QA dan operator · setelah dua paket di atas dan tersedia lingkungan akun yang disetujui. | Jalankan skenario A–B–A di bawah dengan Clerk development. Hentikan rilis bila tujuan salah, data tertukar, atau sesi lama masih dapat menulis. |
| P1 · M19 | Portal dan API · F14/F18, T14/T18. Perlu organisasi sintetis, keanggotaan dan MFA uji. | Admin dengan MFA baru dapat meninjau draf yang berwenang. Tanpa MFA, beda kampus dan persetujuan sendiri ditolak. Draf tetap privat sampai disetujui. |
| P1 · M20 | Privasi dan dokumen · F11/F12, T11/T12. Perlu penyimpanan dan pemindai terisolasi. | Ekspor memerlukan autentikasi ulang. PDF tetap dikarantina saat pemindai gagal. Tautan kedaluwarsa dan akses akun lain ditolak. Uji pemulihan sebelum membuka unggahan. |
| P2 · M21 | Pengajuan internal · setelah M19 dan M20. F15/F16, T15/T16. | Persetujuan eksplisit mengikat versi CV. Kirim serentak menghasilkan satu pengajuan dan satu peristiwa. Cabut akses perekrut lalu pastikan permintaan berikut ditolak. |

### Skenario penerimaan M18

1. Buka detail publik, catat persiapan tab, masuk sebagai A dan pastikan tidak ada pemindahan otomatis. Simpan posisi ke akun A secara eksplisit.
2. Akhiri sesi. Pakai Enter untuk masuk ulang sebagai A. Cocokkan UUID detail, jumlah bookmark dan ketiadaan lamaran otomatis.
3. Keluar lalu masuk sebagai B di browser yang sama. Periksa tampilan, tombol kembali dan respons API untuk memastikan data privat A tidak terlihat. Coba tulis dengan sesi lama dan periksa penolakan.
4. Masuk lagi sebagai A. Pastikan bookmark tetap satu. Lepas dan muat ulang. Catat versi build, mode, lebar layar dan hasil per langkah tanpa token atau identitas.

**Keputusan rilis.** Jika integrasi belum tersedia, tandai pengujian terkait tertunda dan lanjutkan regresi lokal. Bila regresi muncul, batalkan perubahan terkait dan ulangi T01/T04–T06. Jangan mengaktifkan akses akun di Worker katalog. Pilot tetap menunggu [syarat institusi dan operasi](PRODUCTION-READINESS.md), termasuk retensi, pemulihan, privasi telemetri dan penerimaan pengguna. [Relay](RELAY-HANDOFF.md) berjalan terpisah dari keputusan pilot.

## Riwayat tahapan

Satu perubahan kecil yang bisa diuji per PR. Tabel menunjukkan dependensi dan bukti penyelesaian, bukan persentase kemajuan.

| Tahap | Dependensi | Artefak dan bukti |
|---|---|---|
| M0 Produk | Ringkasan riset | Tinjau P1–P5 dan asumsi dengan pengguna |
| M1 Arsitektur | M0 | ADR, kamus data, kontrak, uji pilihan hosting |
| M2 Desain | M0 | Token, prototype 320/390/1440, uji tugas |
| M3 Fondasi | M1 dan token M2 | Workspace, CI, health check dan build tanpa akun cloud |
| M4 Identitas | M3 | Clerk dev, profil dan isolasi T01–02 |
| M5 Direktori | M4 | Fixture terkurasi, filter dan simpan T03–05 |
| M6 Pelacakan | M4 | Mesin status, histori, catatan dan ekspor T07, T09, T11 |
| M7 Eksternal | M6 | Input manual T06 tanpa AI |
| M8 Beranda | M5–M7 | Agregasi dan urutan tenggat T08 |
| M9 Pengingat | M8 | Jadwal, in-app dan retry T10. Rilis personal setelah T01–11 lulus |
| M10 Berkas | M4 | Upload privat, karantina dan versi T12 |
| M11 Impor | M7 | Benchmark T13 dan flag mati secara default |
| M12 Mitra | M5, M6, M10 | Draf, pengajuan dan status T14–16 pada organisasi uji |
| M13 Kampus | M12 | Moderasi, verifikasi, laporan T17–18. Aktifkan jalur internal hanya sesudah T14–18 lulus |
| M14 Kualitas | Semua modul rilis | N01–08, restore, evaluasi biaya |
| M15 Pilot | M14 dan persetujuan | Hasil KPI, daftar masalah, keputusan lanjut |
| M16 Produksi | M15 | Akun institusi, SOP, observabilitas, rollback |
| M17 Akademik | Evaluasi M16 | PRD baru untuk logbook, pembimbing, penilaian |

## Irisan kerja pertama

1. FND-01. Buat workspace produk terisolasi. Pin Node LTS dan pnpm, TypeScript strict, lint dan test. Pertahankan npm dan folder tugas lama. Uji build bersih tanpa secret.
2. FND-02. Tambahkan Hono GET /api/v1/health yang hanya mengembalikan status, halaman React dengan token dan navigasi, kontrak Zod serta smoke test. Tanpa panggilan cloud.
3. FND-03. Migrasi awal users, identities, organizations dan memberships pada PostgreSQL sementara. Buktikan sesi A, B dan tanpa konteks di pool yang sama.
4. FND-04. Implementasikan satu alur vertikal dari katalog fixture ke bookmark dan kembali setelah login. Pisahkan adapter pengujian dari build produksi. Lampirkan bukti mobile dan desktop.

Sejak PR #5, gunakan main sebagai dasar pengembangan dan target PR produk.

## M14.15 · Peran dan penerbitan kampus

F14/F18: pemetaan peran aplikasi Clerk, MFA server, API publikasi persisten, mitra tanpa akun, lowongan redirect dan pengumuman publik tersedia secara lokal. Panduan aktivasi ada di [peran Clerk](CLERK-ROLES.md). Lanjutan: tentukan akun admin/institusi, uji Clerk nyata, migrasi database terisolasi dan koneksi Worker, serta UI koreksi/penarikan sebelum operasional mandiri. Produksi belum diaktifkan.

## M14.9 · Kesiapan integrasi

Katalog berpaginasi, proyeksi portal, pencabutan akses, pilihan storage privat, pelaporan galat terbatas dan konfigurasi staging tersedia di main. Lihat HANDOFF.md untuk batas verifikasi. Pilot tetap menunggu keputusan institusi. Aktivasi autentikasi, verifikasi koneksi Worker, pemindai dan Sentry, uji beban dan latihan pemulihan staging mendahului pengolahan data mahasiswa.

## M14.10 · Integrasi staging terbatas

Worker khusus katalog, peran pembaca, transaksi pengajuan internal dan pengujian pemulihan dokumen tersedia untuk evaluasi. Tutup tahap setelah verifikasi lintas layanan, pengamatan galat sintetis, uji pemulihan dan evaluasi beban. Status aktual ada di HANDOFF.md.

## M14.11 · Demo Hardening & Private Data Integration

Katalog staging, perjalanan mahasiswa per tab, pemeriksaan bucket, korelasi galat, pengujian dua aktor dan pemulihan lokal tersedia. Integrasi privat langsung tetap tertahan hingga tersedia runner dengan kredensial Storage, pemindai dan pengaturan Sentry terverifikasi. Clerk tetap ditunda. Lihat [QA](QA.md) dan [operasi](OPERATIONS.md) untuk cara mengulang pengujian. Pilot menunggu keputusan privasi, retensi, penghapusan, tanggung jawab insiden, anggaran dan pemulihan.

## M14.12 · Shell ruang kerja mahasiswa

UI `/ruang-kerja` menjelaskan onboarding, status integrasi, alur dokumen/lamaran, ekspor dan penghapusan. Adapter baca pribadi hanya memanggil aplikasi dan dokumen setelah sesi tersedia dan `VITE_PERSONAL_WORKSPACE_ENABLED=true`. Nilai bawaan mati; belum ada sesi Clerk atau mutasi pribadi dari UI. T19 dirancang untuk membuktikan flag mati tidak membuat permintaan privat dan halaman dapat dioperasikan dengan keyboard pada lebar ponsel.

Langkah berikut, masih tanpa Clerk: integrasikan API profil dan bookmark, lalu pengingat dengan penyimpanan PostgreSQL dan RLS per pemilik. Setelah itu hubungkan upload PDF privat hanya dengan Storage dan scanner yang benar-benar tersedia. Pengajuan internal perlu persetujuan bertanggal dan versi dokumen, tanda terima idempotensi serta pembacaan status aktual. Jangan aktifkan flag untuk staging. Sebelum mengubahnya, pemilik harus menyetujui identitas, persetujuan berbagi, retensi, penghapusan/pemulihan, pemindaian dan batas biaya.

## Berikutnya · Pengalaman mahasiswa yang utuh

Masukan pemilik 22 Desember 2026 menyebut aplikasi masih terasa seperti demo. Lanjutkan dengan audit pengalaman dan rencana irisan akun, ruang kerja persisten, dokumen privat, serta lamaran mahasiswa. Clerk tetap ditunda sampai pemilik mengizinkan perubahan itu. Implementasi UI atau adapter boleh disiapkan dengan flag mati dan data sintetis. Jangan mengaktifkan fitur tulis publik atau layanan berbayar. Lihat prompt agent berikutnya di [HANDOFF](../HANDOFF.md).

## M14.13 · Profil akun, panduan dan audit produksi

Formulir profil menggunakan API dan pemeriksaan versi di balik flag mati. Klien memvalidasi respons, membatasi waktu jaringan, memisahkan galat sesi dan layanan, serta menghapus tampilan saat sesi berubah. Panduan mahasiswa mengadopsi pola tahapan dan FAQ dari MagangHub dengan identitas produk sendiri. Dokumentasi database menjelaskan seluruh 28 tabel dalam bahasa pengelola kampus.

Audit langsung menemukan layanan demo sehat, konektor Clerk belum terautentikasi, jalur DB personal belum terpasang pada Worker, Storage kosong dan telemetri perlu penghilangan IP. Urutan kelanjutan dan bukti penerimaan ada di [kesiapan produksi](PRODUCTION-READINESS.md). Prioritas berikut: pulihkan akses Clerk dan buktikan sesi → profil → PostgreSQL dengan dua akun sintetis sebelum memperluas mutasi personal.

## M14.14 · Penyegaran UI/UX, Kanban, cadangan dan pratinjau PDF

Palet warna diperbarui ke biru laut–teal di [token CSS](tokens.css), katalog sintetis lokal diperluas ke 18 posisi dengan filter cepat dinamis (`mode`, `field`, **Berbayar**, dan **≤ 7 hari**), serta `/lamaran/baru` mendukung sampul default SVG atau foto kustom aman. Halaman `/lamaran` menambahkan tampilan **Papan tahap (Kanban)** enam kolom dan modal **Cadangan** (ekspor CSV/JSON serta impor JSON tervalidasi dengan gabungkan/ganti semua). Halaman `/dokumen` menambahkan badge versi yang lebih jelas dan **Pratinjau PDF** (ringkasan dokumen atau tampilan PDF asli). Seluruh data simulasi tetap berada di `sessionStorage` per tab; bukti uji lokal dan batasannya dicatat di [HANDOFF](../HANDOFF.md).

## M14.16 · Simpanan dan tracker akun

F05–07: `/ruang-kerja` menyediakan simpan/lepas dari katalog persisten, catatan lamaran eksternal dan perubahan tahap pribadi melalui API, terpisah dari simulasi tab. Supabase demo sudah menerima 014. Lanjutan: uji integrasi dua akun Clerk development → Worker utama → PostgreSQL terbatas pada lingkungan terisolasi, paginasi ringkasan, histori dan pemulihan konflik tanpa kehilangan isian. Jangan mengaktifkan Worker katalog untuk data pribadi.

## M14.17 · DevSecOps dan akun lokal

Paginasi, riwayat, tambah catatan privat, arsip/pulihkan dan unggahan versi PDF terhubung ke API akun dalam build lokal. CI memakai lockfile pnpm, audit dependensi dan pemeriksaan target Worker. Berikutnya uji login Clerk dan pemindai nyata pada lingkungan yang disetujui, pengingat persisten, reautentikasi ekspor dan permintaan penghapusan, lalu pengajuan internal dan moderasi. Operasi pemusnahan tetap memerlukan kebijakan retensi.

## M14.19 · F10 pengingat akun

Jadwal, penjadwalan ulang, pembatalan dan notifikasi baca tersedia lokal di `/ruang-kerja`. Worker pemeliharaan mendukung `REMINDERS_ENABLED=true` dengan koneksi khusus, bawaan mati. Tanpa cron, ruang kerja memeriksa saat dibuka dan setiap menit selama aktif. Belum menerapkan 015 ke Supabase atau menguji N06. Lanjutkan F11 dengan reautentikasi; jangan memusnahkan data tanpa keputusan retensi.

## M14.20 · F11 privasi akun

Implementasi lokal permintaan, verifikasi ulang, tanda terima dan ekspor. Migrasi 016 belum diterapkan; verifikasi ditunda sampai tahap final. Tidak ada pemusnahan otomatis atau keputusan retensi. Berikutnya F12 dan F14–18.

## M14.22 · Alur perusahaan dan moderator

Kode lokal F14 menghubungkan portal, layanan mitra, tinjauan kampus dan PostgreSQL 019. Tindakan internal tetap khusus pengujian. Migrasi 016–019, pengujian penerimaan F11–18 dan uji dua akun nyata masih menjadi prasyarat sebelum pilot. Aturan akademik, peran operator, retensi dan kebijakan persetujuan produksi menunggu keputusan kampus.

## M14.24 · Bukti praproduksi

Pemindai ClamAV lewat soket privat, verifikasi ulang JWT sintetis, perbaikan CI Playwright dan dry-run Hyperdrive lokal tersedia. Berikutnya: buktikan sesi Clerk pada akun uji terpisah, konektor pemindai dan koneksi database pada Worker terisolasi. Jangan membuka pilot hanya berdasarkan tes lokal. Lihat [status layanan](PRODUCTION-READINESS.md) dan [operasi](OPERATIONS.md).

## M16 · Finalisasi presentasi akademik

Versi akademik memprioritaskan tur mahasiswa, simulasi perusahaan dan kampus, katalog publik tanpa akses akun, dokumentasi visual dan cadangan PDF. Pekerjaan produksi dipisahkan dari penilaian kelas.
