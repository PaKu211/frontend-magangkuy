# Kesiapan layanan kampus

## Keputusan rilis

Katalog publik dan akun pribadi tersedia di magangkuy.xyz. [Monitor Sentry](https://luthfi-ar.sentry.io/monitors/2996174/) memantau HTTP health setiap lima menit. [Clerk Production](https://magangkuy.xyz/masuk-clerk) sudah aktif di Worker publik versi `eeea5abe-0463-4fa6-8749-087fce599c08` dengan 100% trafik. Formulir masuk tampil. Google menolak permintaan OAuth karena `client_id` kosong. Login penuh, pemulihan data D1 dan penerusan email otomatis masih perlu diverifikasi. Portal akademik tetap untuk pengujian dengan data sintetis. Lihat [cara memeriksa setiap layanan](SETUP.md).

## Riwayat sebelum aktivasi Clerk · 29 Desember 2026

[Magangkuy](https://magangkuy.xyz/jelajah) memakai `magangkuy-public` versi `a45ca85f-a4c9-4b62-b4aa-3a71857cd09a` pada seluruh trafik. Domain lama dan utama memakai D1 yang sama dengan cookie terpisah. Pertahankan domain lama untuk migrasi passkey. Katalog, asisten Keenable, sandi, verifikasi, pemulihan dan ringkasan melalui Resend sudah diuji. Uji email memakai simulator Resend. Pengiriman ke berbagai penyedia kotak masuk belum diukur.

Penerusan mahasiswa memakai [aturan literal per alamat](STUDENT-EMAIL.md). Subdomain dan Worker penerima aktif. Secret tersedia. Pembacaan alamat tujuan melalui token ditolak 403 kode 10000 saat pengujian. Gunakan aktivasi oleh admin hingga izin akun terkonfirmasi.

Clerk produksi belum aktif. Google dan email muncul dalam uji development terisolasi. Akses `clerk.magangkuy.xyz/v1/environment` mengembalikan 521. Domain utama menolak route Clerk saat tidak ada kunci live yang cocok. Ikuti [aktivasi](PUBLIC-OPERATIONS.md#clerk-dan-google) sebelum mengumumkan Google.

Untuk regresi rilis terakhir, pulihkan versi `f1ff132f-f077-4e81-9c86-f953bd3af616` dan pertahankan D1 sampai 0006. Uji health, katalog, login dan email. Tinjau binding sebelum rollback. Jangan pulihkan versi dengan API key di vars atau diagnostik sementara.

## Riwayat M18.3 dan M18.4 · Persiapan akun akademik

Kode lokal menambahkan pengembalian ke detail, pemeriksaan tenggat, pemulihan simpanan dan [kurasi Keenable](../README.md#kurasi-lowongan-dengan-keenable). Kontrak akun dan basis data tidak berubah. Kurasi operator terpisah dari ringkasan publik. Untuk menonaktifkannya, matikan `KEENABLE_ENABLED` dan cabut kunci operator. Untuk membatalkan perubahan web, bangun ulang versi sebelumnya dengan konfigurasi lingkungan yang sama.

Sebelum trafik produksi akun, tetapkan domain katalog dan akun, origin tujuan, instance Clerk production, basis data institusi beserta peran terbatas dan kebijakan retensi. `tools/release_accounts.py` mengunci instance pengembangan. Jangan gunakan skrip itu untuk produksi. Jalankan [A–B–A](ROADMAP.md#skenario-penerimaan-m18), MFA positif dan negatif, pemulihan data, uji penerimaan serta verifikasi privasi telemetri. Perlu persetujuan institusi. Catat versi aktif dan versi pemulihan sebelum perubahan trafik.

## Status per lingkungan · 28 Desember 2026

**Hanya data sintetis. Pilot dan produksi belum disetujui.** Gunakan tabel ini untuk keputusan rilis. Bagian bertanggal di bawah mencatat hasil pada waktu pengujian, bukan pemantauan langsung.

| Lingkungan | Yang bisa dicoba | Batas dan bukti |
|---|---|---|
| [Katalog staging](https://magangkuy-staging.mlar.workers.dev/jelajah) | Buka detail dan catat persiapan di tab ini | `node tools/check-demo.mjs` lulus 12 permintaan, 24 posisi unik. Catatan tab tidak pindah otomatis ke akun dan tidak dikirim ke perusahaan. |
| [Relay](https://magangkuy-staging.mlar.workers.dev/relay?weeks=16) | Sematkan Product Designer, cari `remote SQL` dan bandingkan dengan Data Engineer | [V4.4](RELAY-HANDOFF.md) memakai katalog simulasi terpisah. Sematan hilang saat muat ulang. Uji agen memakai respons skrip, bukan model nyata. |
| Akun uji | Simpan posisi dan catat riwayat eksternal dengan akun sintetis yang diizinkan | [QA M17.3–17.4](QA.md) mencatat uji dua akun. Tidak diuji ulang pada rilis Relay. Unggah CV dan pengiriman resmi belum dibuka. |
| Organisasi uji | [Clerk development](CLERK-ROLES.md) dan keanggotaan sintetis | Pada 25 Desember satu admin contoh sudah aktif di database, tetapi MFA belum aktif. Akses positif dengan MFA baru belum terbukti. Keanggotaan ini bukan persetujuan kampus. |
| Pilot institusi | Belum boleh menggunakan data mahasiswa | Perlu lingkungan terpisah, persetujuan kampus, uji dokumen dan pengajuan, pemulihan, privasi telemetri serta penerimaan pengguna. |

Rilis staging [M18.1](https://github.com/PaKu211/frontend-magangkuy/commit/fd61daa655e8937a3318b701f4b252a425b1458b) pada 28 Desember: versi Worker `905ec12d-ddb8-47f2-af4d-bfee615de2fa` menerima 100% trafik saat diperiksa. Versi sebelumnya `2ffc3506-22e7-4de8-82d6-b687023b2c46` (`9858fd9`). Untuk pemulihan yang disetujui, cocokkan versi aktif dahulu, pulihkan versi sebelumnya hanya pada staging, lalu ulangi pemeriksaan katalog dan alur demo. Tidak ada migrasi untuk rilis ini.

M18.2 lokal, 28 Desember 2026: `tests/workspace-account.e2e.ts` 10/10 lulus dengan API/session sintetis pada 320 dan 768 px; `npm test` 88 lulus/1 dilewati. Jalur `/masuk` hanya membawa UUID lowongan publik dan membuang parameter lain. Bukti ini bukan login Clerk, pemulihan sesi nyata, atau kesiapan akun/produksi. Aplikasi Clerk yang diperiksa hanya memiliki instance development dengan email-code dan verifikasi email wajib; tidak ada instance production. Perubahan M18.2 telah dipush di `8d6afe4`; dokumentasi handoff di `761fbe6`. Saat pengujian, checks PR #24 dilewati. Belum ada pengaturan Clerk, akun, Worker atau data cloud yang diubah. Pembaruan Git lokal: PR #24 sudah digabung di `0c51665`. Rilis M18.2 belum terverifikasi.

**Status 25 Desember 2026: pengembangan menuju produksi; belum layak menerima data mahasiswa nyata.** Halaman yang berhasil dimuat dan tes lokal yang lulus belum membuktikan seluruh layanan produksi.

Dokumen ini membedakan bukti aktual, pekerjaan teknis dan keputusan kampus. Panduan istilah tersedia di [database untuk pengelola](DATABASE-GUIDE.md).

## Pembaruan M17.3 · akun uji

Akses dibuka untuk semua akun Clerk development dengan email terverifikasi, tanpa hak organisasi otomatis. Dua akun uji berhasil masuk hingga Supabase melalui Worker terpisah dan Hyperdrive dengan verify-full. Persistensi serta isolasi riwayat lamaran terbukti pada uji A–B–A. Ini menggantikan batas pengujian M17.1, bukan persetujuan penggunaan data institusi. SSO kampus, Clerk production, monitoring khusus Worker akun, penyimpanan dokumen dan pemindai privat belum aktif.

## Pembaruan M17.1 · staging

Bukti ini menggantikan audit lama untuk login dan telemetri staging. Formulir Clerk development (email dan Google) termuat di Chromium pada 390 dan 1440 piksel. Endpoint sesi aktif, anonim ditolak 401. JWT sintetis benar diterima dan origin salah ditolak pada bundle lokal. Belum ada bukti sesi pengguna Clerk terverifikasi hingga penyimpanan data privat.

Rilis `bc33b1221c854fe0a41175b874bcfe8c` menerima satu `ui_exception` sintetis yang dikonfirmasi di Sentry. Event tidak memuat email, ID pengguna atau URL. Kolom IP berisi alamat jaringan Cloudflare, bukan bukti penghapusan IP. Periksa pengaturan penyaringan IP dan kebijakan retensi sebelum produksi. Galat 5xx katalog diuji secara lokal tanpa membuat gangguan pada layanan publik.

## Pembaruan M14.24

ClamAV lokal lulus uji PDF sintetis hingga 5 MiB. Integrasi privat di jaringan Worker dan Storage belum terbukti. Saat M14.24, login dua pengguna belum terbukti (lihat hasil berikutnya di M17.3); JWT sintetis tidak menggantikannya. Subdomain workers.dev lama memberi HTTP 404 pada health. Jangan mengandalkan hasil audit lama sebagai bukti ketersediaan. Persetujuan retensi, pemusnahan dan pemrosesan IP tetap prasyarat produksi.

## Riwayat audit sebelum M17.1

| Bagian | Bukti aktual | Makna |
|---|---|---|
| Supabase | Proyek demo aktif, Singapura, PostgreSQL 17; 30 tabel `mk` ber-RLS setelah migrasi 014 | Infrastruktur database tersedia untuk evaluasi |
| Izin database | `anon` dan `authenticated` tidak mempunyai USAGE skema `mk`; role aplikasi tanpa superuser/BYPASSRLS dan bukan pemilik tabel | Batas akses dasar sesuai rancangan; belum menggantikan uji dua akun melalui layanan |
| Login SQL | `mk_portal_backend` dapat login dan hanya mewarisi `mk_runtime` tanpa admin option | Ada persiapan koneksi personal; kredensial tidak dibaca dan koneksi Worker belum terbukti |
| Integritas skema | Nol constraint belum tervalidasi; nol fungsi definer di `mk` tanpa konfigurasi search_path | Pemeriksaan metadata lulus; bukan audit penuh setiap fungsi |
| Katalog | 25 posisi tersimpan, 24 publik; 12 permintaan staging lulus | Jalur baca demo bekerja; median delapan pembacaan 80 ms, maksimum 1.035 ms dari mesin pengujian |
| Storage | Bucket privat, PDF, maksimal 5 MiB, nol objek | Konfigurasi tersedia; belum membuktikan unggah, scanner dan restore |
| Cloudflare | Worker `magangkuy-staging`, `supabase_https`, flag akun/personal/dokumen false, tanpa binding DB/scanner | Deployment aktif tetap katalog demo |
| Clerk | Aplikasi Magangkuy development tersedia; halaman sign-in React berhasil dimuat pada staging | Login development terhubung, tetapi validasi token backend dan penyimpanan personal tetap belum aktif |
| Sentry | Proyek tersedia; 19 kejadian `ui_exception` pada satu kelompok isu | Ingest pernah berjalan. Kejadian tanpa stack sehingga penyebab belum diketahui; IP masih tercatat |
| Observabilitas Worker | Logpush false, observability null, sampling server nol | Bukti Sentry tidak berarti seluruh backend dipantau |

Log Supabase pada jendela 24 jam berisi 72 kejadian pooler, 11 PostgreSQL dan satu edge. Angka tersebut bukan jumlah kegagalan dan belum mengukur kapasitas atau rasio galat.

Worker staging versi 24 Desember menggunakan Clerk development hanya untuk pengalaman sign-in. Environment build memerlukan `VITE_CLERK_PUBLISHABLE_KEY` agar rute login ikut dalam bundle berikutnya; jangan menaruh nilai environment pada source control, dan jangan pakai instance development sebagai login produksi. Observabilitas Worker ber-sampling rendah tanpa persistensi log; fitur API personal tetap ditutup.

## Temuan yang perlu ditindaklanjuti

1. **Pisahkan lingkungan data nyata dari demo.** Fungsi katalog demo anonim sengaja memakai SECURITY DEFINER dan dibatasi ke data sintetis. Jangan menambahkan mahasiswa nyata ke proyek ini atau memperluas fungsi tersebut menjadi API personal. [Penjelasan advisor Supabase](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).
2. **Buktikan sesi dan koneksi personal.** Ulangi skenario M17.3 pada kandidat rilis yang diizinkan. Koneksi administratif Clerk tidak membuktikan sesi aplikasi. Uji kedaluwarsa, pergantian akun dan penolakan lintas pemilik. Jangan membuat identitas simulasi menjadi jalur login publik.
3. **Lengkapi alur personal.** Profil kini memiliki UI baca/tulis di balik flag. Bookmark akun, catatan, pengingat server, pengajuan dan ekspor/hapus belum membentuk perjalanan produksi utuh.
4. **Selesaikan berkas privat.** Butuh pemindai PDF nyata, karantina, kredensial server dan latihan pemulihan database beserta objek. Kebijakan consent/retensi harus menjadi versi resmi, bukan `sim-1`.
5. **Perbaiki konfigurasi privasi telemetri.** Aktifkan penghilangan IP pada proyek Sentry, verifikasi retensi/kuota, lalu kirim kejadian sintetis dan periksa hasilnya. Jangan menambahkan identitas mahasiswa untuk memperbaiki hitungan pengguna. Isu `ui_exception` belum ditandai selesai karena tidak ada bukti akar penyebab.
6. **Ukur performa pada data representatif.** Advisor mencatat 23 foreign key tanpa indeks, 17 indeks belum terpakai, dan dua peringatan RLS. SQL aktual sudah menunjukkan subkueri identitas. Ukur sebelum perubahan indeks atau policy. [Panduan indeks](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) · [Panduan RLS](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan).

Sebelas tabel operasional ber-RLS tanpa policy langsung adalah bagian dari rancangan akses melalui fungsi terbatas, bukan alasan untuk membuka tabel. [Penjelasan advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Tahap peluncuran dan bukti penerimaan

| Urutan | Hasil yang harus terlihat | Penanggung jawab yang dibutuhkan |
|---|---|---|
| 1. Staging personal | Dua akun sintetis login, profil dan bookmark bertahan lintas sesi, akun B tidak melihat data A | Pengembang dan pemilik akses Clerk/database |
| 2. Lamaran lengkap | PDF lolos pemindai, persetujuan jelas, satu tanda terima meski permintaan diulang, status mitra muncul pada mahasiswa | Pengembang, pengelola mitra dan peninjau privasi kampus |
| 3. Operasi | Backup terjadwal; restore DB dan berkas terukur; alarm dapat diterima operator; IP/isi privat tidak masuk telemetri | Pengelola infrastruktur kampus |
| 4. Pilot terbatas | Skenario QA aktif lulus, beban 50 klien diuji, responsif/keyboard/pembaca layar ditinjau, masalah kritis ditutup | Kampus dan tim QA |
| 5. Produksi | Akun layanan institusi, domain, anggaran, SOP insiden, retensi/penghapusan dan jadwal rilis disahkan | Pemilik layanan kampus |

Target teknis mengikuti [SRS](SRS.md): RPO 24 jam, RTO 4 jam, p95 pembacaan 500 ms dan sasaran aksesibilitas WCAG 2.2 AA. Ini target penerimaan, bukan klaim yang sudah dicapai.

## Keputusan kampus yang belum dapat digantikan kode

- Siapa pemilik layanan dan petugas pengganti ketika terjadi insiden?
- Kampus mana yang mengelola data, berapa peserta pilot, dan domain apa yang digunakan?
- Berapa batas biaya bulanan, masa retensi lamaran/CV, serta jadwal penghapusan backup?
- Apakah lokasi data Singapura disetujui, dan siapa yang boleh menyetujui akses mitra?
- Pemindai PDF dan penyimpanan cadangan mana yang tersedia?

Catat keputusan pada dokumen operasional institusi. Jangan menyimpan kredensial atau data mahasiswa di repositori.

## Pengalaman pengguna dan dokumentasi

Referensi visual ditinjau langsung dari [MagangHub Kemnaker](https://maganghub.kemnaker.go.id/): pencarian utama yang jelas, tahapan pendaftaran dan FAQ. Halaman `/panduan` mengadaptasi pola informasi tersebut dengan identitas Magangkuy. Tidak ada klaim subsidi, jumlah perusahaan, pengakuan akademik atau afiliasi Kemnaker yang disalin ke produk.

Unsur ITTS diterapkan melalui biru/navy dan aksen toska, pita nama kampus, serta konteks mahasiswa pada panduan dan ruang kerja. Palet merujuk tampilan publik [Institut Teknologi Tangerang Selatan](https://www.itts.ac.id/); nilai tepatnya merupakan adaptasi aksesibel Magangkuy. Adopsi kampus tetap memerlukan keputusan institusi.

Formulir profil mempertahankan isian ketika versi berubah, meminta tinjauan sebelum menyimpan ulang, dan menutup data ketika sesi berubah. Modul dokumen yang belum tersedia tidak menghalangi penyuntingan profil. Seluruh bukti browser menggunakan respons sintetis.

## Verifikasi dan rollback

Hasil lokal 24 Desember: `pnpm check` lulus (69 tes unit/integrasi, 175 tes browser, enam tes profil dilewati pada build default, lint, typecheck, build, pemeriksaan dokumen dan biaya). Enam tes profil aktif kemudian lulus terpisah di Chromium, Firefox dan WebKit dengan respons sintetis dan pemeriksaan axe. Build staging memakai Clerk development, diuji lokal, lalu dideploy melalui Cloudflare API sebagai versi `a9463d8f-7e93-44c1-8cce-836800459c51`. Upload pertama memiliki MIME keliru dan dirender sebagai teks; sudah diunggah ulang dengan metadata MIME eksplisit. Browser staging kini menampilkan SignIn Clerk Bahasa Indonesia dengan konsol bersih. Health dan katalog 200. Worker observability diaktifkan pada sampling rendah dan tanpa persistensi log; personal/auth/dokumen tetap false. Wrangler dry-run lulus. Screenshot panduan/profil ponsel dan desktop tersimpan di `docs/screens/`.

Jalankan `pnpm check`, `pnpm test:postgres`, `pnpm worker:check`, dan pengujian workspace aktif sesuai [QA](QA.md). Mesin Windows audit ini belum bisa menjalankan PostgreSQL sementara: `bash` mengarah ke WSL2 yang gagal mulai karena virtualisasi tidak tersedia. Gunakan runner Linux dengan PostgreSQL untuk membuktikan suite native; jangan menganggapnya lulus dari hasil PGlite.

Perubahan UI/profil ini tidak memerlukan migrasi. Rollback dengan mengembalikan commit aplikasi dan mempertahankan `VITE_PERSONAL_WORKSPACE_ENABLED=false`. Audit tidak mengubah data atau konfigurasi cloud. Nilai rahasia tidak dicatat.

## Pemeriksaan terbatas 25 Desember 2026

Melalui Supabase MCP, 30/30 tabel mk ber-RLS, login portal bukan superuser dan tidak memiliki BYPASSRLS langsung, bucket privat kosong. Fungsi request_privacy dan partner_change belum terpasang. Cloudflare CLI memverifikasi origin Hyperdrive sintetis dengan cache nonaktif; `python3 tools/check_private.py` lulus dry-run binding, bukan koneksi remote. Pencarian Sentry untuk staging dalam tujuh hari tidak menghasilkan event. Belum ada bukti penyaringan IP atau pengiriman baru. Tidak ada persetujuan institusi untuk memproses data nyata.

## M14.25 · Transport database Worker

Jalur bundle Worker → binding Hyperdrive Miniflare → PostgreSQL TLS telah diuji lokal, termasuk penolakan CA lain. `cf hyperdrive get` tidak menampilkan sslmode pada origin saat pemeriksaan. Jangan menyimpulkan mode TLS remote dari hasil lokal atau menyamakan dry-run dengan deploy. Verifikasi koneksi dan konfigurasi sertifikat origin pada lingkungan privat tetap wajib sebelum pilot.

## M14.26 · Karantina dokumen

Bundle Worker berhasil memindai PDF menggunakan ClamAV lokal melalui soket Unix dan menyimpan status di PostgreSQL. Pengujian ini memakai R2 emulasi. Belum ada rute pemindai dari edge, otorisasi layanan di jaringan privat atau hasil uji penyimpanan Supabase nyata. Pertahankan DOCUMENTS_ENABLED nonaktif di lingkungan bersama sampai bukti itu tersedia.

## M15.1 · Pembaruan database demo

Menggantikan informasi ketertinggalan skema pada M14.24: migrasi remote sampai 019 sudah terpasang. Sebelum dan sesudah migrasi: 25 lowongan, 24 terbit, nol identitas, lamaran dan permintaan privasi. RLS aktif pada 30 tabel. Dua fungsi sensitif menolak konteks tanpa aktor. Pemeriksaan koneksi sebagai login portal belum selesai; sesi pengelola tidak boleh berganti menjadi role tersebut. Fitur privat tetap mati di staging.

## M16 · Finalisasi presentasi akademik

Pengecualian M16: workers.dev diizinkan hanya pada Worker staging katalog baca saja. Data privat, monitoring, sesi nyata dan pemindai remote tidak diaktifkan. Catatan HTTP 404 sebelumnya berlaku sebelum rilis akademik.
