# Keamanan, privasi dan operasi

## Klasifikasi dan kendali

| Kelas | Contoh | Kendali minimum |
|---|---|---|
| Publik | Lowongan terbit dan sumber publik | Moderasi, kedaluwarsa, pembatasan laju, invalidasi cache |
| Privat mahasiswa | Profil, tautan eksternal, catatan, reminder | Pemilik saja, no-store, hapus cache saat logout |
| Terbatas | CV, transkrip, bukti identitas, snapshot lamaran | Bucket privat, enkripsi, grant per versi, audit akses |
| Operasional | Audit, metrik, idempotency key | Akses berbasis fungsi, redaksi, retensi terpisah |
| Rahasia | Kunci penyedia, DSN database, token sesi | Secret manager lingkungan. Tidak dalam Git, bundel klien, log atau contoh |

Gunakan [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) sebagai checklist tinjauan. Sebelum menerima data nyata, sepakati pengendali dan pemroses, dasar pemrosesan, pemberitahuan, penerima, lokasi lintas negara, penanganan hak pengguna, jadwal pemusnahan dan prosedur insiden dengan pihak kampus. Jangan mengklaim kepatuhan hukum dari rancangan ini.

## Kontrol implementasi

- Verifikasi sesi, organisasi dan kepemilikan di setiap operasi. Tolak default. Periksa ulang izin sebelum akses objek. Moderator tidak otomatis berhak membaca CV. Jangan sediakan shared key mitra seperti demo.
- Gunakan TLS dengan verifikasi sertifikat, origin eksplisit, CSP sesuai Clerk dan aset aktual, proteksi CSRF bila memakai cookie, query terparameter, escaping bawaan React. Hindari HTML mentah dan pengambilan URL arbitrer dari input.
- Batasi laju per akun dan sumber untuk pencarian, unggah, laporan, impor dan ekspor. Ukur dampak NAT bersama kampus. Berikan 429 dan waktu tunggu, jangan memblokir satu kampus tanpa jalur pemulihan.
- Upload ke key acak tanpa nama asli dalam bucket karantina. Verifikasi ukuran nyata, signature PDF dan hasil scanner. Sajikan attachment melalui izin baca pendek maksimal 60 detik. Cabut penerbitan izin baru saat ditarik. Untuk pencabutan seketika gunakan proxy berotorisasi, karena URL yang sudah diterbitkan dapat berlaku sampai habis.
- Ekspor CSV netralkan formula spreadsheet. Unduhan privat berumur pendek, autentikasi ulang dan pencatatan akses. Jangan menyertakan catatan perekrut atau data pelapor lain.
- ID permintaan aman untuk korelasi. Daftar izin log meliputi template rute, kode, waktu, versi dan kategori hasil. Redaksi header, query, body, email, identitas, signed URL dan isi dokumen termasuk pada pelacak error.

## Operasi normal

| Sinyal | Ambang awal | Tindakan |
|---|---|---|
| 5xx | >1% selama 10 menit dengan ≥100 permintaan | Triage per rute, matikan fitur terakhir, pertimbangkan rollback |
| Jadwal tertunda | Tertua >5 menit | Periksa lease, clock dan antrean gagal. Replay dengan kunci sama |
| DB, storage, AI | 50%, 80%, 95% anggaran | Tinjau tren, kurangi opsional, hentikan impor sebelum melampaui kuota |
| Backup | Tidak ada salinan tervalidasi dalam 24 jam | Eskalasi, jalankan cadangan pengganti, blokir perubahan berisiko |
| Potensi akses salah | Satu laporan kredibel | Isolasi segera dan lakukan prosedur insiden |

Jadwal usulan sampai disahkan untuk pilot: upload yatim dibersihkan dalam 24 jam, ekspor sementara dalam 1 jam, log teknis 14 hari. Masa simpan lamaran, dokumen, audit, akun terhapus dan backup wajib disahkan sebelum data nyata. Jangan menyimpan teks AI mentah. Gunakan permintaan penghapusan yang memeriksa dependensi, mencabut sesi, menjadwalkan penghapusan identitas, objek dan data terkait, lalu menyampaikan hasil. Saat restore, terapkan kembali penghapusan yang tercatat sebelum membuka layanan.

## Runbook

1. Rilis dari commit teruji. Verifikasi migrasi kompatibel versi lama, backup, konfigurasi per lingkungan, flags, batas biaya dan penanggung jawab. Terapkan schema tambahan lebih dulu, API lalu web. Uji login, akses negatif, simpan, pengiriman dan notifikasi.
2. Jika regresi, tutup flag terdampak dan kembalikan versi aplikasi terakhir yang kompatibel. Jangan membalik migrasi destruktif otomatis. Cocokkan antrean dan periksa duplikasi.
3. Cadangkan PostgreSQL dan objek privat secara terpisah dalam bentuk terenkripsi. Catat manifest, waktu dan jumlah. Restore ke lingkungan terisolasi dengan email, AI dan webhook mati. Cek checksum, jumlah, foreign key dan penolakan akses dua akun. Ukur kehilangan data dan durasi aktual terhadap N05.
4. Bila ada dugaan kebocoran, batasi akses, hentikan penerbitan URL, lindungi bukti minimal, cabut kunci terdampak, tentukan periode dan pengguna terdampak. Koordinasikan respons dengan pemilik sistem dan pejabat kampus sesuai kewajiban berlaku. Jangan memposting detail sensitif di issue publik.
5. Catat kronologi, tindakan, pengujian pemulihan, persetujuan membuka layanan dan tindak lanjut. Jika rahasia masuk Git, rotasi dahulu. Menghapus file pada commit baru tidak menghapus riwayat.

## Keberlanjutan

Inventaris akun domain, GitHub, Clerk, runtime, DB, storage, email dan monitor beserta pemilik, pengganti, tanggal berakhir, metode pemulihan dan batas biaya disimpan secara privat di luar Git. Sebelum pilot pastikan dua pengelola institusi dapat memulihkan layanan. Uji penggantian Clerk Student yang hanya berlaku selama kelayakan dan pastikan MFA admin tidak hilang. Rujuk [harga Clerk](https://clerk.com/pricing), [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) dan [penggunaan data AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/).

## M14 · Evaluasi biaya

Jalankan `python3 tools/cost.py tools/cost.example.json`. Berkas contoh memakai satuan fiktif untuk menguji perhitungan. Dengan anggaran 100, biaya 85 dan kredit 20, pemakaian naik dari 65% menjadi 85% saat kredit berakhir. Pada 100.000 permintaan, biaya per 1.000 permintaan berubah dari 0,65 ke 0,85. Skenario ini melewati ambang pengurangan fitur opsional setelah kredit habis.

Untuk membandingkan Azure dan Supabase, buat salinan privat per penawaran. Gunakan satu mata uang, periode bulanan dan wilayah yang sama. Isi budget, requests, credit dan delapan komponen. Setiap komponen menghitung fixed + max(0, units − included) × rate. Gunakan jumlah aktual yang memenuhi syarat untuk credit. Included hanya untuk kuota tetap. Jika kuota promosi berakhir, hitung ulang dengan kuota reguler. Untuk tarif bertingkat, masukkan total hasil kalkulator penyedia sebagai fixed dan nolkan variabel lainnya. Jangan mengisi nol untuk harga yang belum diketahui.

Threshold menunjukkan ambang tertinggi yang dicapai dari 50, 80, 95 dan 100 persen. Angka nol menunjukkan penggunaan di bawah 50%. Belum ada tarif wilayah atau anggaran institusi yang dikonfirmasi. Tidak ada keputusan pembelian atau pengaktifan layanan dari perhitungan ini.

## M14 · Latihan pemulihan

Jalankan `pnpm exec vitest run packages/db/restore.test.ts --silent=false`. Tes membuat tiga akun sintetis dan tiga PDF contoh, mengenkripsi arsip PGlite serta setiap objek di memori dengan kunci sementara, lalu menutup basis data sumber. Pemulihan membuka instans terpisah, mencocokkan checksum dan relasi, menerapkan kembali satu penghapusan dan menguji akses akun A, B, akun terhapus dan sesi tanpa konteks. Kunci hilang saat proses berakhir. Mekanisme ini hanya untuk latihan sekali jalan.

Sebelum pilot, ulangi runbook pada backup terjadwal dan penyimpanan objek privat terisolasi, dengan kunci yang dapat dipulihkan secara independen. Catat waktu transaksi terakhir yang pulih, umur cadangan, durasi pemulihan hingga akses tervalidasi, jumlah objek dan bukti pencabutan akses. Hentikan aktivasi jika isolasi atau integritas gagal.

## M14.5 · Pengoperasian dokumen

1. Setelah migrasi 006, pasang DOCUMENT_RATE_SECRET acak dengan entropi minimal 32 byte di secret manager API. Gunakan representasi teks minimal 32 karakter. Pastikan hanya edge tepercaya yang dapat menentukan CF-Connecting-IP. Rotasi rahasia memulai penghitung sumber baru. Pantau 429 dan dampak NAT kampus sebelum menetapkan batas pilot.
2. Gunakan wrangler.maintenance.jsonc untuk Worker terpisah dengan CLEANUP_DATABASE_URL khusus dan binding PRIVATE_DOCUMENTS ke bucket privat yang sama dengan API untuk lingkungan tersebut. Cocokkan database dan bucket, periksa inventaris dan pastikan tidak ada kewajiban menahan objek. Uji di staging dengan data sintetis terlebih dahulu. DOCUMENT_CLEANUP_ENABLED tetap false sampai kebijakan disetujui.
3. Jika diaktifkan, jadwal lima menit memproses hingga 25 versi per siklus. Hanya kunci private/ berbentuk UUID yang tercatat sebagai purged atau masih quarantine setelah 23 jam dan tanpa lampiran yang diproses. Versi ready, blocked, lampiran, objek tanpa metadata dan kunci lama di luar pola dilewati. Rekonsiliasi objek tanpa metadata secara manual dengan inventaris dan cadangan. Hindari menghapus berdasarkan usia bucket saja.
4. Kegagalan penyimpanan tidak mengembalikan akses. Setelah 10 menit tugas dapat mengambil ulang pekerjaan yang terputus. Penghapusan R2 berulang harus idempoten. Penghapusan manual yang sudah berhasil juga diperiksa sekali oleh tugas ini. Pantau kegagalan, antrean tertua dan biaya operasi. Target 24 jam bergantung pada kapasitas dan ketersediaan layanan. Bila antrean menumpuk, investigasi sebelum menaikkan kapasitas. Hentikan jadwal dan matikan flag bila pasangan database dan bucket diragukan.

## M14.6 · Pemeriksaan sebelum staging

1. Jalankan migrasi hanya pada cluster uji sekali pakai melalui pnpm test:postgres. Skrip memilih port sementara dengan Python 3, memasang sertifikat uji, menjalankan transaksi dua sesi, pengujian API dan rollback. Sediakan alat PostgreSQL 15+ di PATH. Jangan menyalin kredensial staging ke tes.
2. Pastikan pnpm worker:check membangun Worker HTTP dan maintenance. Proses ini tidak menerapkan konfigurasi ke cloud. Gunakan peran terpisah untuk maintenance.
3. Vite meneruskan byte PDF dan membatasi ukuran sesuai rute. Vite tidak menyediakan binding bucket, identitas edge atau pemindai. Uji integrasi memakai Miniflare. Aktivasi akun, jadwal dan penyimpanan asli tetap menunggu staging.

## M14.9 · Staging terisolasi

1. Untuk proyek baru, tinjau biaya dan wilayah. Siapkan packages/db/staging/000_roles.sql sekali, lalu 001–013 menurut nomor. Bila alat migrasi menyediakan transaksi, keluarkan hanya BEGIN dan COMMIT terluar. Terapkan staging/supabase_bucket.sql khusus Supabase baru dan staging/demo.sql khusus demo. Jangan masukkan script staging ke migrasi produksi. Jangan ulangi bootstrap pada proyek yang sudah berisi data.
2. Periksa hak skema mk, kebijakan RLS, peran tanpa LOGIN dan tanpa BYPASSRLS, 24 posisi publik dari 25 serta satu draf tersembunyi. Gunakan login aplikasi terpisah yang hanya mewarisi mk_runtime. Jangan memakai postgres atau kunci API sebagai login database. Periksa sertifikat TLS dengan mode verify-full. Role mk_document_maintenance hanya untuk Worker terjadwal.
3. Jalankan pnpm build:demo lalu pnpm worker:check. M16 mengaktifkan workers.dev hanya untuk Worker staging baca saja. Pratinjau URL versi, akun, dokumen dan telemetri tetap mati. Dalam mode persisten tanpa DATABASE_URL atau HYPERDRIVE, API memberi 503. Mode simulasi dipilih saat deploy dengan DEMO_SOURCE=fixture dan CATALOG_ENABLED=false. Jangan pasang rute publik sebelum pembatasan akses staging dan pemeriksaan biaya.
4. Atur DOCUMENT_STORAGE=supabase, SUPABASE_URL berupa origin proyek, SUPABASE_BUCKET=magangkuy-private dan SUPABASE_STORAGE_SECRET melalui pengelola rahasia server. Kunci sb_secret_ berkewenangan tinggi. Pisahkan per lingkungan dan rotasi jika bocor. Jangan gunakan awalan VITE_ untuk rahasia. Konfigurasi pembersih harus menunjuk bucket yang sama dengan kredensial terpisah. Pertahankan DOCUMENTS_ENABLED dan DOCUMENT_CLEANUP_ENABLED mati sampai sesi, batas permintaan, PDF_SCANNER dan otorisasi terbukti. Tidak ada akses anonim ke bucket. Uji PDF sintetis di bawah 5 MiB, unggah kedua ditolak, karantina, hasil pemindai gagal, tiket sekali pakai, digest, penolakan lintas akun dan penghapusan ulang. Hitung permintaan keluar termasuk pemeriksaan metadata dan batch pembersih sebelum menjadwalkan cron.
5. Sentry bersifat opsional. Siapkan SENTRY_DSN publik untuk ingest, SENTRY_RELEASE berupa SHA pendek, SENTRY_ENVIRONMENT demo, staging atau production dan SENTRY_SAMPLE_RATE antara nol dan satu. Build web memakai nama sama berawalan VITE_ untuk keempat nilai publik. Tanpa DSN dan rilis valid pengiriman mati. Bila konfigurasi lain lengkap dan rate kosong, nilai bawaan 5 persen. Sesuaikan dengan kuota yang telah dikonfirmasi. Gunakan proyek terpisah dan nonaktifkan penyimpanan IP. Uji satu kegagalan sintetis dan cocokkan request_id dengan X-Request-Id. Audit payload sebelum mengaktifkan. Jangan kirim URL, token, catatan, PDF atau nama. Session Replay, tracing, profil dan unggahan source map tetap mati. Konfigurasikan alarm lonjakan galat, regresi per rilis dan batas kuota setelah pengujian penerimaan. Sampling tidak menjamin batas biaya.
6. Hentikan rollout jika ada hasil berbeda, galat akses atau kuota tak terduga. Matikan modul, pertahankan audit, kembalikan versi Worker terdahulu dan ikuti rollback SQL di DATABASE.md. Jangan hapus data atau bucket untuk mengatasi kegagalan aktivasi.

## Worker katalog demo

Untuk staging sintetis baru saja, sesudah seed jalankan packages/db/staging/catalog_role.sql lalu demo_catalog.sql. Fungsi public.magangkuy_demo_catalog() sengaja bisa dipanggil oleh anon. SECURITY DEFINER memakai search_path tetap, kueri statis dan kolom eksplisit. Hanya posisi internal terbit dari demo-campus dan demo-karsa pada kemitraan yang memenuhi syarat, maksimal 24. Jangan gunakan proyek ini untuk data nyata. Panggilan langsung ke RPC dapat memakai kuota di luar Worker.

Pilih DEMO_SOURCE=supabase_https, CATALOG_ENABLED=true dan DEMO_CATALOG_URL berupa origin proyek. Pasang hanya DEMO_PUBLISHABLE_KEY melalui Worker Secrets. Jangan gunakan service role atau DATABASE_URL di Worker demo. Pengalihan HTTP tidak diikuti. Kegagalan koneksi memberi 503. Alamat publik saat ini diaktifkan terpisah dari konfigurasi deploy yang privat secara bawaan. Verifikasi ulang setiap deploy. Nonaktifkan alamat Worker dan jalankan REVOKE EXECUTE ON FUNCTION public.magangkuy_demo_catalog() FROM anon untuk menutup kedua jalur. Untuk pembatalan penuh hapus fungsi setelah mencabut akses dan hapus binding. Biarkan akun pembaca NOLOGIN.

Setelah akses disetujui, jalankan node tools/check-demo.mjs --fixture untuk memeriksa 12 posisi contoh. Tanpa argumen, skrip menuntut katalog persisten dengan 24 posisi. Anggarkan 12 permintaan API per putaran. Kalikan byte respons terukur dengan jumlah putaran untuk estimasi awal volume JSON tanpa kompresi. Hitung aset, koneksi PostgreSQL dan lalu lintas antarpenyedia terpisah. Periksa kuota aktual sebelum menaikkan trafik. Pengukuran serial ini hanya untuk diagnosis.

## M14.11 · Pemeriksaan dan pemulihan

- **Audit staging 21 Desember 2026.** Supabase Singapura aktif, 24 posisi, anon tanpa akses skema mk dan hanya proyeksi demo yang dipakai Worker. Bucket magangkuy-private tidak publik, kosong, khusus PDF 5 MiB. Tidak ditemukan kebijakan pada storage.objects. Periksa ulang sebelum setiap latihan. Cloudflare menggunakan supabase_https dan hanya secret publishable. Tidak ada binding pemindai, kredensial penyimpanan, koneksi database privat atau DSN. Sampling nol. Jangan menaruh secret berhak tinggi di Worker ini.
- **Data contoh.** [014_demo_briefs.sql](../packages/db/staging/014_demo_briefs.sql) sudah diterapkan sekali. Skrip data khusus staging ini mempertahankan ID, tenggat dan izin. Seluruh perubahan batal jika 24 posisi awal tidak cocok atau sudah menerima lamaran. Untuk pemulihan, jalankan salinan dengan undo bernilai true hanya setelah memeriksa versi dan menghentikan perubahan katalog. Trigger tetap menaikkan versi. Jangan mengulang seed. Skema umum tetap 013.
- **Cloudflare.** Versi staging 0dd6cea2-52c5-4193-ad12-35577ac3e3dc melayani aset demo dan API baca. Untuk membatalkan, arahkan deployment staging ke ed0a29e7-d937-4daa-99a9-8e66265851b4. Periksa ulang alamat workers.dev, binding dan node tools/check-demo.mjs. Rollback Worker tidak mengubah isi database.
- **Dokumen.** Adapter menolak metadata bucket yang tidak sesuai. Bila DELETE tidak mengembalikan nama objek yang tepat, HEAD harus mengonfirmasi 404. Jika gagal, jangan mengakui pembersihan. Periksa antrean lalu ulangi sweep. Untuk latihan dengan server privat, catat jumlah objek sebelum dan sesudah, karantina sisa yang tidak dikenal, dan rekonsiliasi kunci dengan metadata. Jangan hapus seluruh prefiks.
- **Pemantauan.** Verifikasi paket dan sisa kuota Sentry, lokasi ingest, penyaringan IP, retensi dan anggaran galat sebelum memasang DSN serta release. Mulai dengan satu kejadian sintetis pada staging privat dan cocokkan ID dengan respons. Hentikan dengan sampling nol. Replay tetap mati. Tidak ada bukti ingest atau kuota dari tes lokal.

## M14.12 · Batas ruang kerja

Flag build `VITE_PERSONAL_WORKSPACE_ENABLED` harus tidak disetel atau `false` untuk demo/staging. Jangan mengubah wrangler staging untuk membukanya; flag ini mengontrol UI saja dan tidak menyediakan identitas atau backend. Tidak ada akses Clerk yang diaudit melalui konektor pada pemeriksaan ini. Audit Cloudflare read-only menemukan satu Worker `magangkuy-staging`, settings observabilitas/logpush nonaktif dan deployment aktif dari 21 Desember 2026. Daftar secret sengaja tidak dibaca karena endpoint metadata secret berisiko mengembalikan material rahasia. Supabase project `magangkuy-demo` aktif di `ap-southeast-1` dengan migrasi sampai `staging_demo_catalog_https`, dan semua tabel `mk` yang terdaftar memiliki RLS. Nilai secret tidak dibaca. Sentry tidak memiliki konektor yang tersedia; konfigurasi lokal menyatakan sampling nol dan ingest belum terbukti.

Read-only SQL mengonfirmasi `magangkuy-private` tidak publik, membatasi tipe PDF dan ukuran 5 MiB; `storage.objects` memiliki nol baris saat audit. Ini tidak membuktikan akses upload, download, pemindaian atau penghapusan objek.

Jangan menganggap UI ini sudah mengaktifkan penyimpanan lintas sesi. Sampai sesi terverifikasi, upload scanner dan kontrak privasi siap, gunakan data contoh saja. Penghapusan akun perlu alur permintaan yang memeriksa dependensi serta pemulihan sebelum penghapusan; tombolnya sengaja tidak operasional.

## M14.17 · Batas lokal dan pemeriksaan sebelum deploy

`pnpm dev` mengikat loopback. Jangan membuka Vite ke jaringan untuk melewati pemeriksaan host. Sampling Sentry tanpa nilai eksplisit adalah nol. Periksa pemrosesan IP penyedia sebelum mengaktifkan pengiriman. `apps/web/public/_headers` berlaku untuk aset statis, direplikasi pada pratinjau Vite. CSP aset membatasi frame, objek, base dan handler inline; allowlist skrip Clerk belum diberlakukan. Uji OAuth dan MFA sebelum memperketat script-src.

Gunakan `cf` untuk pemeriksaan Cloudflare. Sebelum mengaktifkan limiter, periksa keunikan namespace, biaya, privasi alamat sumber yang menjadi kunci sementara di edge, dan dampak NAT kampus. Jangan catat IP atau header otorisasi. Verifikasi `API_LIMIT` di kedua bundle melalui `pnpm worker:check` (dry-run Wrangler lokal). Untuk rollback gunakan versi Worker terakhir yang teruji tanpa mengaktifkan rute privat pada demo. Pemeriksaan ini tidak menyetujui deploy.

## M14.24 · Pemindai PDF lokal dan syarat aktivasi

Jalankan sebagai akun non-root terisolasi. Gunakan ClamAV dengan pembaruan resmi FreshClam. Tambahkan `DatabaseDirectory`, `LocalSocket` dan `TemporaryDirectory` absolut ke salinan `tools/clamd.conf`. Gunakan direktori privat mode 0700, ruang sementara terbatas dan terpisah dari bucket. Jalankan clamd dengan `TZ=UTC` dan adaptor `node apps/api/scanner.ts` dengan `CLAMD_SOCKET` menunjuk LocalSocket dan `SCANNER_SOCKET` menunjuk soket HTTP lain. Batasi akses kedua soket, jangan publikasikan TCP clamd. Pantau kegagalan pembaruan dan usia basis yang telah dimuat; pemeriksaan dilakukan setiap pemindaian. Basis lebih dari 72 jam, jam masa depan, respons ambigu, kegagalan mesin dan waktu habis tidak memberi izin baca. Penghentian operasi: matikan DOCUMENTS_ENABLED terlebih dahulu. Jangan memasang basis pengujian pada host layanan.

Binding Worker memerlukan jalur terautentikasi privat terpisah yang mempertahankan byte PDF dan Content-Length. Jalur itu belum terpasang. Sebelum aktivasi, uji kegagalan jaringan, saturasi empat koneksi, timeout, penolakan akses tanpa identitas layanan, kebersihan log, penghapusan sementara, kapasitas dan biaya. Pemindai bukan bukti bahwa PDF aman dirender langsung.

## M14.24 · Pemeriksaan Worker privat tanpa deploy

`python3 tools/check_private.py` membaca metadata melalui `cf hyperdrive list`, mencocokkan origin sintetis, port 5432, database postgres, login mk_portal_backend dan cache nonaktif. Skrip menolak kecocokan ganda dan membuat konfigurasi sementara terpisah tanpa aset, rute, workers.dev, pratinjau publik atau autentikasi aktif. Wrangler hanya menjalankan dry-run lokal; konfigurasi dibuang setelahnya. Uji negatif tanpa akun Cloudflare: `python3 -B tools/test_private.py`. Ini bukan bukti sesi Worker, hak SQL efektif, API privat atau konfigurasi Access. Jangan menggunakan target sintetis untuk data nyata.

## M17.2 · Pemeriksaan build akun terisolasi

Dengan `VITE_CLERK_PUBLISHABLE_KEY` development dari lingkungan build, jalankan `python3 -B tools/check_private.py --account`. Skrip memeriksa format kunci dan host Clerk, menurunkan issuer dari kunci yang sama, lalu membangun aset Vite mode `account` di direktori sementara. Workspace dan API personal aktif hanya dalam konfigurasi sementara. Origin `https://accounts.invalid` sengaja tidak dapat dipakai untuk login. Setelah M17.4 portal organisasi aktif di build akun. Dokumen, impor, simulasi pengajuan internal dan sampling tetap nonaktif. Tidak ada perubahan pada aset demo, secret, DNS atau Worker terpasang.

Validator mewajibkan `mtls.sslmode=verify-full` dan `mtls.ca_certificate_id` berbentuk UUID dari metadata Hyperdrive. Konfigurasi ini belum membuktikan koneksi berhasil. Sebelum uji jarak jauh, buat batas akses privat yang disetujui, cocokkan origin frontend dengan azp JWT, dan pastikan konfigurasi Clerk milik aplikasi yang benar. Validasi format kunci tidak membuktikan kepemilikan instance. Jangan mengganti origin dengan URL demo. Untuk kembali ke pemeriksaan tanpa akun, hilangkan `--account`.

## Penanganan permintaan pemusnahan sebelum persetujuan institusi

- Permintaan tetap menunggu. Tanda terima tidak membuktikan penghapusan, penutupan akun, pencabutan sesi atau purging cadangan. Jangan menjanjikan batas waktu yang belum disahkan.
- Inventarisasi profil, catatan, simpanan, riwayat lamaran, lampiran yang dipakai, objek karantina, identitas, notifikasi, audit, cadangan dan salinan pada pemroses. Gunakan ID kasus di sistem terbatas, bukan isi PDF atau catatan di log.
- Minta pemilik kebijakan dan peninjau privasi menetapkan dasar pemrosesan, pemicu dan durasi per kategori, pengecualian akademik atau legal hold, pemegang kewenangan, serta penanganan pemulihan cadangan. Jika belum jelas, jangan jalankan pemusnahan.
- Setelah disetujui, latih prosedur pada salinan sintetis, termasuk kegagalan parsial, retry idempoten, bukti isolasi akun lain dan pemulihan yang tidak menghidupkan data terhapus. Tinjau hasil secara independen sebelum membuka operasi destruktif. Tidak tersedia jadwal penghapusan akun otomatis.

## M14.27 · Cloudflare Builds untuk katalog baca saja

Worker `magangkuy-staging` mengikuti `main`. Periksa `cf builds workers get` dengan tag skrip sebelum merge. Kedua build memakai `pnpm run build:demo`. Deploy main memakai `pnpm exec wrangler deploy --config wrangler.staging.jsonc`. Preview cabang memakai `pnpm exec wrangler preview --ignore-base-config --config wrangler.staging.jsonc` dengan fixture lokal, limiter 141704 dan tanpa akses database. Jangan menjalankan deploy tanpa target eksplisit dari root karena `wrangler.jsonc` adalah Worker privat. Jangan aktifkan workers.dev atau rute privat untuk menyelesaikan kegagalan preview. Setelah merge, periksa versi dan distribusi trafik melalui `cf workers deployments list`, terpisah dari pemeriksaan HTTP. Jika terjadi regresi, pulihkan versi staging sebelumnya tanpa mengubah database.

## M17.1 · Clerk dan Sentry untuk demo

Target main Cloudflare Builds memakai VITE_CLERK_PUBLISHABLE_KEY development; hanya rute /masuk memuat Clerk pada demo. Worker menerima CLERK_ISSUER dan SENTRY_DSN via pengelola secret. APP_ORIGIN harus sama dengan origin staging. SESSION_CHECK_ENABLED terpisah dari AUTH_ENABLED. Privasi: jangan memakai akun nyata untuk pengujian; Clerk memproses data login sesuai konfigurasi pengembang. Tidak ada SSO kampus otomatis. Preview cabang tidak menjalankan verifikasi atau pengiriman event. Sentry hanya menerima kode tetap, ID korelasi, lingkungan dan versi Worker. Tidak ada replay atau pengiriman stack. Untuk menghentikan, set SENTRY_SAMPLE_RATE ke 0, SESSION_CHECK_ENABLED ke false dan lepaskan publishable key dari build berikutnya. Jangan mengaktifkan endpoint privat untuk mengatasi kegagalan login.

## M17.3 · Rilis Worker akun terpisah

`python3 -B tools/release_accounts.py` memeriksa sidik kunci publik Clerk development dari `VITE_CLERK_PUBLISHABLE_KEY`, metadata Hyperdrive dan CA, membangun aset sementara, membundel `apps/api/src/accounts.ts`, lalu menjalankan dry-run `cf` tanpa provisioning. Hanya dengan persetujuan rilis tambahkan `--deploy`. Target tetap `magangkuy-accounts.mlar.workers.dev`, tanpa URL preview. Binding pembatas 120/menit memakai pass-through `unsafe:ratelimit` CLI cf 1.4.0 karena tidak tersedia tipe native di format ini. Periksa binding sesudah upgrade CLI. Jalankan `node tools/check-staging-login.mjs` dan periksa versi serta alokasi trafik via `cf workers deployments list --worker magangkuy-accounts`.

Akses aplikasi memakai Clerk langsung, bukan allowlist Cloudflare Access. Pastikan klaim di [panduan Clerk](CLERK-ROLES.md) aktif. Pemulihan: alihkan trafik ke versi akun sebelumnya yang teruji atau tutup subdomain akun di Cloudflare. Jangan mengalihkan API ke staging. Tidak ada migrasi; pertahankan database dan jangan menghapus identitas uji otomatis. Deployment main hanya merilis demo, bukan Worker akun. Sentry demo tidak memantau Worker akun.

## M17.4 · Portal organisasi

Worker akun mengaktifkan PARTNER_ENABLED dan CAMPUS_ENABLED. Portal draf dan review tidak lagi memerlukan INTERNAL_DEMO_ENABLED. Dokumen dan pengajuan internal tetap ditutup. Rollback ke versi `73691346-0e40-41f8-b361-0f3200e03b52` untuk menutup layanan organisasi tanpa menghapus akun. Jangan memberi akses organisasi sebelum proses [penetapan akses](CLERK-ROLES.md). Untuk produksi, gunakan domain institusi yang disetujui, instance Clerk production dengan klaim yang sama, basis data terpisah dan prosedur pemberian/pencabutan akses yang diaudit. Skrip rilis saat ini sengaja menolak instance lain.
