# Serah terima Magangkuy · 22 Desember 2026

## Mulai di sini · main

**Katalog staging sudah terhubung ke Supabase. Fitur akun dan dokumen privat belum dibuka untuk publik.** Lanjutkan dari main terbaru di PaKu211/frontend-magangkuy. Branch magangkuy dan arahan lama untuk mengaktifkan Clerk adalah riwayat. Pertahankan berkas tugas kuliah dan pekerjaan agen lain.

- [Demo kampus](https://magangkuy-staging.mlar.workers.dev/jelajah) · [acuan sebelum M14.11](https://github.com/PaKu211/frontend-magangkuy/commit/371154990c1a32320f394c7aeb04f1cca95a901f) · [CI M14.10](https://github.com/PaKu211/frontend-magangkuy/actions/runs/50806897490)
- Baca [panduan agen](AGENTS.md), [indeks](MAGANGKUY.md), [roadmap](docs/ROADMAP.md), [operasi](docs/OPERATIONS.md), [QA](docs/QA.md) dan [handbook infrastruktur](docs/handbook/11-infrastructure.mdx). Periksa HEAD, status Git, perubahan setelah commit acuan dan konfigurasi layanan sebelum menulis kode.

### Konteks dan keputusan pemilik

Magangkuy membantu mahasiswa mengelola perjalanan magang. ITTS merupakan calon pengguna institusional. Adopsi, pendanaan dan infrastruktur kampus belum dipastikan. Prioritaskan demo berbiaya rendah dengan data sintetis, UI bahasa Indonesia dan pengalaman ponsel serta desktop. Alur manual tetap tersedia tanpa AI. Jangan masukkan data mahasiswa, CV asli atau rahasia ke repo, log maupun telemetri.

Pertahankan React, Vite, TypeScript, Hono dan PostgreSQL. Cloudflare Workers dan Supabase Free Singapura dipakai untuk demo. Clerk tetap pilihan identitas utama dan **ditunda atas arahan pemilik**. Otorisasi tetap di backend dan database. Pertahankan adapter R2, aktivasinya terkendala pembayaran. Appwrite hanya alternatif. Evaluasi Azure atau VPS kampus setelah ada dukungan institusi. Jangan mengaktifkan layanan berbayar atau produksi tanpa keputusan pemilik.

### Pekerjaan dan bukti M14.9–M14.10

| Area | Hasil dan batas verifikasi |
|---|---|
| Katalog publik | Worker magangkuy-staging memakai apps/api/src/staging.ts khusus baca. Browser publik menampilkan 18 + 6 posisi, empat hasil SQL, detail Analis Data dan health ok. Rute dokumen memberi NOT_FOUND. Mode lokal fixture berisi 12 contoh dan harus dipilih secara eksplisit. |
| Database | Migrasi sampai 013 sudah diterapkan di magangkuy-demo. Fungsi staging di packages/db/staging/demo_catalog.sql hanya membaca maksimal 24 posisi internal terbit dari demo-campus dan demo-karsa. Pemeriksaan SQL menemukan 24 ID unik, nol draf dan anon tanpa akses skema mk. |
| Lamaran | apps/api/src/portal-store.ts dan 013_internal_requests.sql menangani pengajuan dengan versi CV, idempotensi dan perubahan status perekrut. Diuji dengan identitas simulasi di PostgreSQL sementara. Formulir akun langsung dan pengiriman publik tetap nonaktif. |
| Dokumen | Bucket magangkuy-private disiapkan untuk PDF hingga 5 MiB. Tes mencakup isolasi pemilik, karantina, tiket sekali pakai dan pengulangan pembersihan memakai PostgreSQL serta transport Storage simulasi. Koneksi objek dan pemindai sungguhan belum dibuktikan. |
| Kualitas | CI acuan lulus 58 uji unit/integrasi, 143 uji browser dan 8 uji PostgreSQL. Rollback, penerapan ulang dan tiga dry-run Worker lulus. Tampilan demo lokal diperiksa pada 390 dan 1440 px. Uji lokal 200 permintaan dengan respons Supabase yang direkam menghasilkan nol galat. Kapasitas staging belum terukur. |

### Keputusan operasional yang perlu dijaga

Koneksi PostgreSQL langsung dan pooler menghasilkan 503. Pemilik menyetujui RPC HTTPS terbatas khusus data demo. Login mk_catalog_demo dicabut, kata sandinya dihapus dan DATABASE_URL dilepas dari Worker. Gunakan DEMO_SOURCE=supabase_https dan DEMO_PUBLISHABLE_KEY di Worker Secrets. Jangan memasang service role di Worker publik. Permintaan HTTPS berhasil setelah redirect diatur manual dan respons gagal ditolak. Jangan mengikuti redirect yang dapat membawa kredensial ke host lain.

Fungsi SECURITY DEFINER public.magangkuy_demo_catalog() dapat dipanggil langsung oleh anon dan memakai kuota di luar Worker. Jangan pindahkan fungsi ini ke database institusi. Untuk menutup akses, nonaktifkan alamat publik dan cabut EXECUTE dari anon sesuai [prosedur operasi](docs/OPERATIONS.md). Konfigurasi wrangler.staging.jsonc mematikan workers.dev secara bawaan, sedangkan alamat demo diaktifkan terpisah. Periksa kembali setelah deploy. Jangan mengulang bootstrap, seed, atau migrasi yang telah diterapkan.

## M14.11 · Demo Hardening & Private Data Integration

**Status 21 Desember 2026.** Perjalanan mahasiswa dan pengerasan staging tersedia. Integrasi privat langsung belum lolos verifikasi. Mulai dari [Beranda](https://magangkuy-staging.mlar.workers.dev/beranda) untuk membuka posisi, menyiapkan lamaran, membuat CV contoh dan melanjutkan dari kartu katalog. Catatan Persiapan berbeda dari pengajuan resmi. Penyimpanan contoh tetap per tab. Tidak ada identitas baru, produksi, paket berbayar atau data mahasiswa.

**Audit sebelum perubahan.** Baseline e791cb9. Ditemukan 24 posisi dengan deskripsi identik, tanpa fasilitas. Adapter hanya memeriksa nama dan privasi bucket serta menerima respons penghapusan kosong. Worker khusus baca belum memberi ID korelasi saat gagal. Supabase aktif dengan bucket privat kosong khusus PDF 5 MiB dan tanpa kebijakan storage.objects. Cloudflare hanya memiliki secret publishable untuk katalog, tanpa pemindai, kredensial Storage dan DSN. Kuota Sentry belum dapat diperiksa.

**Hasil.** [Pembaruan data khusus staging](packages/db/staging/014_demo_briefs.sql) sudah diterapkan. Ada 24 deskripsi unik versi 2 dan empat posisi berkeahlian SQL. Jangan ulangi seed atau pembaruan ini. [Kontrak](docs/API.md), [operasi](docs/OPERATIONS.md), [QA](docs/QA.md) dan [handbook](docs/handbook/11-infrastructure.mdx) menjelaskan korelasi galat, perilaku adapter, latihan pemulihan, prosedur rollback serta batas bukti.

- PostgreSQL 17 sementara lulus 8 tes termasuk dua aktor, karantina, pemindai gagal, perubahan digest, pemulihan objek di memori, tiket sekali pakai dan pembersihan ulang. pg_dump dan pg_restore ke database kedua mempertahankan manifest dokumen. Uji perubahan konten dan rollback lulus. Transport Storage, pemindai, identitas dan ingest Sentry disimulasikan.
- Uji awal staging setelah perubahan konten dan UI berhasil pada 390 dan 1440 piksel. Dua putaran masing-masing 12 permintaan serial lulus. Median delapan pembacaan katalog 310 dan 302 ms, maksimum 11.373 dan 7.465 ms dari runner melalui proksi. Belum ada pengukuran kapasitas pilot. Fokus saat memuat ulang halaman kedua kemudian diperbaiki dan diuji ulang di WebKit.
- Versi akhir staging 0dd6cea2-52c5-4193-ad12-35577ac3e3dc lulus 12 permintaan serial berikutnya (median 306 ms, maksimum 4.120 ms) dan alur lampiran pada 390 dan 1440 piksel. pnpm check lulus dengan 60 tes unit atau integrasi, 151 tes browser termasuk WebKit, pemeriksaan dokumen, biaya, lint dan build. Tiga dry-run Worker lulus. Hasil lokal tidak menggantikan CI pada commit main.
- Tindak lanjut privat memerlukan runner dengan secret server, pemindai PDF nyata, serta pemeriksaan paket, ingest dan retensi Sentry. Probe Storage sengaja dilewati tanpa kredensial. Jangan membuka rute akun atau dokumen. Sepakati retensi, penghapusan, privasi, biaya, respons insiden dan pemulihan sebelum pilot.

## Masukan pemilik · pengalaman produk · 22 Desember 2026

Pemilik menilai aplikasi masih terasa seperti demo, meski katalog dan tampilan staging sudah ditingkatkan. Penyebab yang terkonfirmasi meliputi Clerk yang ditunda, data mahasiswa dan pengingat yang hanya bertahan di tab, dokumen privat yang belum dipakai aplikasi, serta tidak adanya pengiriman lamaran nyata. Tampilan login saja tidak menyelesaikan kebutuhan persistensi dan alur produk. Permintaan ini mencatat arah pengembangan, belum mengubah keputusan menunda Clerk atau mengaktifkan layanan privat.

Langkah berikut adalah menyiapkan irisan pengalaman mahasiswa yang layak untuk ditinjau: login, ruang kerja personal persisten, dokumen privat, lamaran dan status yang tersambung. Sebelum mengimplementasikan Clerk, periksa status akses proyek dan konfigurasi, lalu usulkan tahap aktivasi yang aman dan biaya yang terukur. Jangan mengaktifkan Clerk, layanan berbayar, atau fitur tulis pada staging sampai keputusan pemilik eksplisit. Jika Clerk belum tersedia, lanjutkan UI dan adapter di balik flag nonaktif dengan tes sintetis. Pastikan demo tetap jelas diberi label dan alur contoh tidak menyerupai pengiriman resmi.

## M14.12 · Shell ruang kerja mahasiswa · 22 Desember 2026

Basis `7153af8` (main). `/ruang-kerja` menyediakan onboarding dan status akun, dokumen privat, lamaran internal, ekspor serta penghapusan. Flag `VITE_PERSONAL_WORKSPACE_ENABLED` mati secara default. Dengan flag mati shell tidak meminta API personal. Adapter baca yang disiapkan memakai token sesi dari provider masa depan dan membaca aplikasi/dokumen dengan `no-store`; belum ada UI untuk mutasi, unggah, pengajuan, ekspor atau penghapusan. Clerk tetap ditunda dan penyedia sesi belum dipasang. Kembali ke `/beranda` hanya membuka simulasi per tab dan tidak mengirim lamaran.

Audit read-only: proyek Supabase `magangkuy-demo` aktif di Singapura (`ap-southeast-1`), migrasi terdaftar sampai `staging_demo_catalog_https`, 28 tabel `mk` yang terlihat ber-RLS, dan bucket `magangkuy-private` privat dengan PDF 5 MiB; `storage.objects` berisi 0 baris. Worker `magangkuy-staging` ditemukan dengan logpush dan observabilitas Cloudflare nonaktif; deployment aktif tetap versi 21 Desember. Konfigurasi katalog tetap baca-saja. Nilai rahasia tidak dibaca. Endpoint daftar metadata secret Worker ditolak peninjau otomatis karena responsnya bisa memuat material rahasia; tidak dicoba ulang. Tidak ada konektor Clerk atau Sentry yang tersedia. Source mengonfirmasi AUTH_ENABLED, DOCUMENTS_ENABLED dan PERSONAL_ENABLED false pada config staging serta sample Sentry nol; ingest, scanner asli dan status/kuota Clerk atau Sentry tidak dibuktikan.

Pemeriksaan lokal: `python3 tools/check_docs.py`, `pnpm lint`, 60 tes Vitest dan `pnpm build` lulus. `pnpm worker:check` lulus tiga dry-run. `pnpm test:postgres` terblokir karena `initdb` tidak tersedia. `pnpm check` menjalankan validasi dokumen, biaya, lint, tes dan build dengan sukses lalu gagal saat Playwright mencoba browser yang tidak terpasang. Unduhan Playwright dari CDN mendapat HTTP 403; `/usr/bin/chromium` pada runner menunjuk ke biner yang tidak ada. T19 belum dieksekusi di browser. Tidak ada migrasi, staging write, deploy atau biaya layanan.

Langkah selanjutnya: lengkapi sesi Clerk hanya setelah pemilik menyetujui; tambah persisten profile/bookmark/reminder UI dan tes dua akun; lalu alur privat dokumen dengan scanner nyata, persetujuan pengajuan, status serta ekspor/hapus yang bisa dipulihkan. Ulangi T01–T12/T19, akses negatif, pemulihan PostgreSQL dan Storage, lalu verifikasi staging jalur baca. Keputusan pemilik masih dibutuhkan untuk aktivasi Clerk, kebijakan retensi/penghapusan, consent berbagi dokumen, ketersediaan scanner, ekspor, recovery dan anggaran. Rollback tanpa migrasi dengan menghapus rute/komponen `/ruang-kerja`; flag staging tetap mati.

## M14.13 · Persiapan Clerk development lokal · 22 Desember 2026

Branch `feat/local-clerk-dev` berangkat dari `b9c1f49875a4b671d31c27188f7192c0a7be6265`. Pemilik menyetujui checklist setup Clerk. `@clerk/react` menyediakan `ClerkProvider`, masuk/daftar/keluar dan bridge token hanya di Vite development. Production build diuji tidak memuat string/provider Clerk. Token tetap hanya di memori; server memverifikasi klaim JWT, lalu adapter database yang ada memetakan `(issuer, subject)` dan mengikat UUID internal pada transaksi. Tidak menerima owner dari browser. Data profil, Storage dan pengiriman tidak diaktifkan.

Panduan [CLERK_LOCAL.md](docs/CLERK_LOCAL.md) menjelaskan `apps/web/.env.local` yang diabaikan Git tanpa nilai key. Tidak ada key, issuer, pengguna atau data riil yang dipakai. Clerk MCP tidak tersedia. Plugin `clerk/skills` dipasang lewat fallback pada Cursor dan VS Code; pemasangan untuk GitHub Copilot CLI gagal karena CLI tersebut tidak terpasang dan OpenCode tidak termasuk target installer. `clerk whoami --json` berakhir dengan kode 1 tanpa keluaran yang dipakai; CLI belum berhasil ditautkan. Login nyata menunggu pemilik menjalankan autentikasi CLI dan memberi konfigurasi lokal pada instance Development yang telah dipilih. Tidak membuat aplikasi baru.

| Pemeriksaan lokal | Hasil |
|---|---|
| Node dan pnpm | Node `v24.21.0` aktif (memenuhi `>=24 <25`, tetapi tidak sama dengan pin `.node-version` `24.24.0`). pnpm `11.25.0` via Corepack. `pnpm install --frozen-lockfile` lulus. |
| TypeScript dan build | `pnpm exec tsc --noEmit` dan `pnpm build` lulus. Aset produksi tidak memuat chunk/marker Clerk. |
| Unit/integrasi PGlite | `pnpm test`: 67 tes lulus. Termasuk JWT sintetis valid/expired, `azp`/issuer salah, retry token, token dua pemilik, bridge logout, error jaringan, serta isolasi RLS dan pemetaan issuer-subject yang sudah ada. |
| Dokumen | `python tools/check_docs.py` lulus untuk 15 Markdown. |
| Worker | `pnpm worker:check` lulus tiga dry-run, termasuk konfigurasi staging yang tetap `AUTH_ENABLED=false`, `PERSONAL_ENABLED=false` dan `DOCUMENTS_ENABLED=false`. Tidak deploy. |
| `pnpm check` / lint | Gagal pada `pnpm lint`: Biome melaporkan 103 masalah format/line-ending pada banyak file baseline yang tidak diubah. Tidak menjalankan formatter massal. Pemeriksaan Biome terarah atas file kode baru/berubah lulus. |
| Browser dan PostgreSQL native | Tes ruang kerja dicoba, tetapi Chromium tidak terpasang. `pnpm test:postgres` terblokir karena WSL2 tidak dapat berjalan tanpa virtualisasi; tes PostgreSQL native tidak lulus atau dianggap terlewati. |

Node aktif masih perlu disamakan dengan `.node-version` sebelum pemeriksaan akhir/CI. Bukti responsif/keyboard baru ditambahkan di Playwright tetapi belum terjalankan. Tidak ada migrasi, perubahan layanan cloud, flag staging atau deploy. Commit `4f48b79e0de5cd48252911e936126baed5283d7c` sudah dipush ke `origin/feat/local-clerk-dev`. PR untuk ditinjau: https://github.com/PaKu211/frontend-magangkuy/pull/new/feat/local-clerk-dev. Jangan push ke `main`; GitHub Pages berjalan otomatis pada push `main`.

## M14.14 · Login Clerk development dan penghentian Funnel · 23 Desember 2026

Basis `6d2258a` pada branch `feat/local-clerk-dev`. Clerk memakai aplikasi Development Magangkuy yang sudah dipilih pemilik; tidak membuat aplikasi/pengguna uji dan tidak mengubah pengaturan staging/produksi. Pemilik mengonfirmasi login melalui browser berhasil.

Untuk membantu login, Tailscale Funnel sempat diminta dan diaktifkan ke server Vite lokal. Sesudah pemilik mengonfirmasi login, Funnel dihentikan dengan `sudo tailscale funnel --https=443 off`. Pemeriksaan `tailscale funnel status` dan `tailscale serve status` sama-sama menunjukkan tidak ada konfigurasi. Setelah itu proses Vite yang dikelola sesi dihentikan; port lokal 5173 tidak lagi listen. `APP_ORIGIN` lokal dikembalikan ke `http://127.0.0.1:5173`; tidak ada tautan akses privat atau key yang dicatat di sini. Tidak menjalankan ulang suite tes atas permintaan pemilik; perubahan diperiksa dengan `git diff --check` dan validasi dokumen sebelum push.

Tidak ada migrasi, deployment, fitur tulis publik atau perubahan data layanan. Setelah sesi ini, akses Clerk tetap hanya untuk development lokal sampai pemilik meminta akses jaringan lagi. Pertahankan aplikasi Clerk yang sama; jangan jalankan `init` atau mengaktifkan staging/produksi.

Pemilik kini telah menghubungkan plugin Sentry dan membuat proyek `magangkuy`; cakupan yang dipilih adalah frontend React serta Cloudflare Worker. Kode memakai adapter envelope minimal yang sudah ada, bukan SDK: hanya kategori galat tetap dan ID korelasi, tanpa stack trace, URL, body, token, identitas atau isi dokumen. DSN proyek tidak dimasukkan ke Git. Pengaturan lokal disediakan di [SENTRY.md](docs/SENTRY.md). Tidak ada perubahan konfigurasi Cloudflare atau staging, dan sampling staging tetap nol.

### Instruksi kelanjutan agent

Tinjau PR M14.13 dan CI untuk commit terbaru pada branch `feat/local-clerk-dev`. Jangan merge. Samakan Node dengan `.node-version`, pasang browser Playwright bila tersedia, lalu ulangi pemeriksaan unit, e2e keyboard/responsif, lint terarah, typecheck, build, dokumentasi dan Worker dry-run. Untuk PostgreSQL native, gunakan runner dengan virtualisasi/WSL2 yang berfungsi. Catat hasil, jangan menyebut tes terblokir sebagai lulus. Login Clerk Development telah dikonfirmasi berhasil pada 23 Desember 2026 menggunakan aplikasi yang sudah dipilih; jangan jalankan `init`, membuat aplikasi/pengguna, atau meminta key di chat. Pertahankan flag staging/produksi, migrasi, fitur tulis dan deploy tetap tidak aktif kecuali ada persetujuan pemilik. Untuk Sentry, gunakan panduan `docs/SENTRY.md`; ingest runtime belum diuji dan jangan mengubah konfigurasi staging atau deploy.

## Prompt agent berikutnya

Lanjutkan Magangkuy dari PaKu211/frontend-magangkuy pada main terbaru. Baca AGENTS.md, HANDOFF.md, MAGANGKUY.md, docs/ROADMAP.md, docs/API.md, docs/OPERATIONS.md, docs/QA.md, docs/ARCHITECTURE.md, dan seluruh docs/handbook/. Audit ulang repository serta konfigurasi Supabase, Cloudflare, Clerk dan Sentry. Masukan pemilik adalah pengalaman masih terasa seperti demo karena Clerk ditunda, data pengguna hanya per tab, dokumen privat dan pengiriman lamaran belum aktif.

Susun lalu implementasikan langkah berikut menuju aplikasi mahasiswa yang utuh. Pertahankan React, Vite, TypeScript, Hono, PostgreSQL, Supabase Free Singapura dan Worker katalog baca-saja. Clerk tetap ditunda sampai pemilik mengubah keputusan secara eksplisit. Jangan aktifkan layanan berbayar, deployment produksi, atau fitur tulis publik. Jika koneksi Clerk/Storage/scanner tidak tersedia, buat UI serta adapter di balik flag mati dan uji dengan identitas sintetis. Utamakan rancangan tahap akun, penyimpanan persisten lamaran/pengingat, dokumen privat, dan transisi pengalaman dari demo ke ruang kerja pengguna.

Jangan menganggap login saja cukup. Telusuri persetujuan pengguna, isolasi data per pemilik, migrasi serta rollback, onboarding, empty/loading/error states, pemulihan akun, ekspor dan penghapusan data, responsif, keyboard, serta keterangan yang jelas tentang tindakan yang benar-benar terkirim. Perbarui kontrak, tes akses negatif, dokumentasi, roadmap dan HANDOFF. Jalankan pnpm check, pnpm test:postgres dan pnpm worker:check. Verifikasi staging hanya untuk jalur baca yang sudah disetujui. Laporkan implementasi, simulasi, integrasi yang benar-benar teruji, keterbatasan dan keputusan yang masih perlu pemilik. Buat commit yang jelas, push ke main dan periksa CI untuk SHA tersebut.

### Pemeriksaan untuk agen berikut

Gunakan Node sesuai .node-version dan pnpm sesuai package.json. Jalankan pnpm install --frozen-lockfile, pnpm check, pnpm test:postgres pada klaster sementara dan pnpm worker:check. Jalankan pnpm build:demo untuk aset demo. node tools/check-demo.mjs memeriksa staging persisten dengan 12 permintaan baca. Opsi --fixture hanya untuk deployment simulasi. Perbarui HANDOFF.md, dokumen teknis dan handbook MDX sesuai hasil aktual. Simpan perubahan ke main dan verifikasi CI pada SHA yang baru.

## Riwayat pengembangan

PR #5–#9 telah digabungkan ke main. Entri berikut mencatat keadaan pada masing-masing tahap. Gunakan ringkasan di atas untuk keputusan aktif.

## Format entri lanjutan

Tanggal dan branch · tugas dan ID kebutuhan · perubahan serta alasan · file utama · perintah dan hasil nyata · yang belum diuji · keputusan terbuka beserta pemilik · risiko dan rollback · satu langkah berikut yang bisa langsung dikerjakan. Gunakan SHA commit sebelumnya atau tautan PR agar tidak membuat referensi ke commit yang belum terbentuk.

## M3 · 21 Desember 2026 · branch magangkuy

Basis dokumen 24b79cd. Branch produk memiliki root sendiri untuk menghindari pencampuran dengan file akademik. Target PR berikut adalah magangkuy. Prototipe SQLite tidak diimpor. Baca README untuk perintah. FND-01 dan FND-02 berjalan. FND-03 mencakup empat tabel dan RLS baca pada satu sesi PGlite yang dipakai ulang. Uji koneksi pool PostgreSQL jaringan masih diperlukan. FND-04 baru mencakup katalog sintetis dan bookmark sementara. Kembali setelah login dan persistensi menunggu M4–M5.

Vitest lokal lulus untuk kontrak, rute dan isolasi. Playwright Chromium lokal lulus pada 320, 390, 768, 1440 px. Wrangler dry-run berhasil tanpa binding. Belum ada deploy atau koneksi data nyata. CI jarak jauh perlu diperiksa pada commit yang didorong. Rollback dengan kembali ke commit produk terakhir yang teruji. Jangan reset main.

Langkah pertama M4 adalah menyediakan adapter sesi terverifikasi dan uji sesi palsu khusus tes, lalu menambahkan mapping issuer dan subject dengan hak minimal. Jangan memberi runtime umum akses bebas ke identities. Ganti bridge Vite untuk rute privat dan pastikan isolasi sesi sebelum menyimpan bookmark permanen.

## M4 parsial · 21 Desember 2026

Clerk ditunda oleh pemilik. Jangan mencoba koneksi, membuat aplikasi baru atau menyalakan login sampai diminta. AUTH_ENABLED mati secara default. Login, Google OAuth, profil UI, sesi asli, persistensi bookmark dan uji pool jaringan belum selesai. Gunakan instance Development yang sudah ada ketika dilanjutkan. Jangan commit konfigurasi lokal.

Fondasi GET/PATCH /api/v1/me memerlukan token Bearer, origin resmi dan versi If-Match untuk perubahan nama tampilan atau zona waktu. Adapter uji disuntikkan hanya pada Vitest. Migrasi 002_profile.sql menambah pemetaan issuer dan subject serta kebijakan UPDATE pemilik. Tes isolasi PGlite memakai role mk_runtime. Belum diterapkan pada DB terkelola. Sebelum mengaktifkan, uji signature, rotasi kunci, penolakan lintas issuer, alur sesi dan SSL provider aktual. Pastikan role aplikasi terpisah dari owner migrasi.

Pilihan awal jangka panjang adalah Supabase PostgreSQL dengan anggaran institusi, bukan asumsi kuota gratis permanen. Azure for Students tetap kandidat eksperimen. Belum ada benchmark atau provisioning. Pekerjaan mandiri berikut yang tidak memerlukan Clerk adalah katalog publik M5 dengan fixture, filter dan detail.

## M5 · 21 Desember 2026 · Internship Discovery

Basis 7142204. Jalur publik F03–F04 dengan API katalog dan detail sintetis, filter URL, pengurutan, perbandingan dua atau tiga lowongan dan penanganan gagal muat. F05 menggunakan sessionStorage sesuai penundaan akun. Uji browser di 320, 390, 768 dan 1440 px mencakup reload, undo, kembali, perbandingan, filter dan retry. Lihat README dan docs/API.md. CI menyimpan gambar katalog, filter, detail dan perbandingan. Rollback ke basis M4 bila perlu, tanpa migrasi.

Clerk tetap ditunda. Sebelum data nyata, ganti snapshot dengan sumber terkurasi, waktu server WIB dan izin akun untuk bookmark. M6 dapat dimulai dari mesin status, catatan dan histori dengan fixture sintetis tanpa login. Jangan memperlakukan simpan atau klik tautan sebagai pengiriman lamaran.

## M6 · Application Management lokal · 21 Desember 2026

Basis 62dc18d. F07, F09 dan ekspor lokal F11 tersedia di /lamaran untuk simulasi tanpa akun. Model domain dan aturan transisi di packages/contracts/tracker.ts. UI dimuat terpisah saat menu Lamaran dibuka. Uji domain di tests/core.test.ts dan browser di tests/tracker.e2e.ts meliputi konflik versi, arsip, CRUD catatan, tahap akhir, unduh CSV/JSON dan penghapusan data tab. Rollback ke M5 tidak memerlukan migrasi server.

Clerk tetap ditunda. Pengguna tanpa akun tidak mendapat akses server privat. F11 terkait akun, autentikasi ulang, isolasi lintas pengguna dan pelacakan resmi mitra menunggu M4 dan modul terkait. Data hanya contoh. M7 berikutnya adalah input eksternal manual, ID mandiri, waktu kirim opsional sesuai tahap, deteksi duplikasi dan validasi sumber HTTPS. Jaga pemisahan dari bookmark, publikasi dan pengiriman resmi.

## M7 · External Internship Management · 21 Desember 2026

Basis 97f721d. F06/T06 tersedia secara manual di /lamaran/baru. Lihat README, docs/API.md, apps/web/src/external.tsx dan packages/contracts/tracker.ts. Tes di tests/core.test.ts serta tests/external.e2e.ts mencakup tanggal WIB, duplikasi, keyboard, tautan, perubahan metadata dan isolasi dari pengiriman. Bukti visual di docs/screens. Tanpa migrasi DB atau biaya layanan. Sebelum rollback ke M6, ekspor JSON dan tutup tab simulasi karena M6 tidak memahami metadata eksternal.

Clerk tetap ditunda. Gunakan data sintetis satu tab, tanpa sinkronisasi, scraping atau impor AI. Tahap berikutnya M8 Beranda dan urutan tenggat T08. Abaikan tenggat kosong dan gunakan batas eksklusif closesAt. Sebelum menerima data pribadi, selesaikan autentikasi, akses pemilik dan pengujian isolasi akun.

## M8 · Dashboard dan Beranda · 21 Desember 2026

Basis 99e23c8. F08/T08 di /beranda menggabungkan bookmark M5 dan lamaran M6–M7 secara lokal. Lihat apps/web/src/home.tsx, packages/contracts/dashboard.ts dan docs/API.md. Tes domain di tests/core.test.ts dan browser di tests/dashboard.e2e.ts mencakup pergantian hari WIB, hari ketujuh, navigasi keyboard, pemulihan katalog dan pencegahan hitung ganda. Bukti responsif di docs/screens/dashboard-*.png. Rollback ke M7 tanpa migrasi atau perubahan penyimpanan.

Clerk dan sinkronisasi tetap ditunda. Katalog M5 masih memakai tanggal simulasi tetap, sementara agenda memakai jam perangkat. Langkah berikutnya M9 pengingat T10. Pisahkan jadwal wawancara atau tes dari tenggat pendaftaran. Hentikan pengingat daftar setelah dilamar atau ditutup dan pastikan retry tidak menggandakan notifikasi. Jangan aktifkan email atau layanan produksi tanpa izin.

## M9 · Pengingat dan notifikasi · 21 Desember 2026

Basis 8185f5e. F10 tersedia untuk simulasi satu tab. Lihat README, docs/API.md, packages/contracts/reminders.ts dan apps/web/src/reminder-store.ts. T10 lokal mencakup dua penjadwal dalam dua dokumen seasal pada tab yang sama, kegagalan tulis sementara, hilangnya konfirmasi sesudah tulis, reload, penjadwalan ulang dan pembatalan. Bukti di tests/reminders.e2e.ts, tests/core.test.ts dan docs/screens. Rollback ke M8 tanpa migrasi DB. Tutup tab simulasi untuk membuang antrean lokal sebelum mencoba ulang.

Clerk tetap ditunda. Belum ada pengiriman server, notifikasi sistem atau email. Uji dua pekerja PostgreSQL, isolasi akun dan target N06 tetap perlu dilakukan sebelum rilis personal. M10 berkas privat bergantung pada M4. Tanpa autentikasi gunakan fixture sintetis lokal saja. Jangan membuka unggahan anonim atau menyimpan CV nyata di browser.

## M10 · Document Management · 21 Desember 2026

Basis 657bd26. F12 simulasi di /dokumen dan lampiran pada lamaran katalog. Generator PDF sintetis di apps/web/src/sample-pdf.ts. Metadata versi di doc-store.ts dan lampiran tetap mengacu ke revisi tertentu. T12 lokal di tests/core.test.ts dan tests/documents.e2e.ts meliputi batas ukuran, penolakan isi berbeda, hasil pindai, akses pemilik, kedaluwarsa dan versi lama. Bukti visual di docs/screens. Tidak ada migrasi atau aktivasi layanan. Rollback ke M9 dengan menutup tab simulasi sebelum memuat ulang aplikasi.

Clerk tetap ditunda. Rute apps/api/src/documents.ts terkunci tanpa DocumentPort. Pengujian menggunakan adapter tiruan. Jangan hubungkan berkas nyata sebelum menyelesaikan M4, RLS, pemindai, karantina privat dan verifikasi staging sesuai docs/API.md. Akses perekrut dan pengiriman resmi belum aktif. M11 berikutnya adalah impor teks publik dengan tinjauan per bidang, tolok ukur T13 dan fitur AI mati secara bawaan.

## M11 · AI-Assisted Import · 21 Desember 2026

Basis 41709ce. F13 dan T13 tersedia di /lamaran/baru melalui apps/web/src/import-panel.tsx. Aturan dan klasifikasi lokal berada di packages/contracts/imports.ts dan local-model.ts. Lihat README untuk alur, docs/QA.md untuk benchmark, ADR-06 untuk batas dan rollback serta docs/API.md untuk rute server yang tetap terkunci. Bukti visual dalam docs/screens/import-*.png dan paste-390.png. Tidak ada migrasi, kredensial, deployment atau aktivasi Clerk.

Tahap berikutnya M12 Mitra, T14–16. Pertahankan simulasi sintetis terpisah dari akses produksi selama M4 dan kebijakan organisasi belum teruji. Jangan mengirim catatan pribadi, teks impor, bukti atau berkas nyata ke mitra.

## M12 · Partner Management · 21 Desember 2026

Basis 475c0f3. Buka /mitra dan /simulasi-internal dari Beranda dalam satu tab. Navigasi portal dimuat terpisah. Lihat packages/contracts/partner.ts untuk F14–16, apps/web/src/partner-store.ts untuk data sintetis, apps/api/src/partner.ts untuk kontrak transaksi dan tests/partner.* untuk T14–16. Simulasi menyimpan satu snapshot per perubahan pada mk:partner-lab:v1. Browser memeriksa kembali versi CV M10 saat mengirim. Identitas contoh dan isi sessionStorage tidak memberikan otorisasi server. Tidak ada migrasi, aktivasi Clerk atau deployment. Rollback dengan kembali ke M11 dan tutup tab simulasi.

M13 berikutnya menangani moderator kampus, pengaduan, verifikasi dan laporan. Gunakan operasi review yang memerlukan MFA, kampus sesuai dan tanpa keanggotaan di perusahaan terkait. Penugasan perekrut saat ini berasal dari data contoh. Jangan otomatis memberikan akses kandidat kepada pembuat lowongan. Pertahankan pemisahan katalog publik sampai T14–18 serta pengujian layanan nyata lulus. Lihat docs/API.md dan docs/QA.md untuk batas produksi.

## M13 · Portal kampus · 21 Desember 2026

Melanjutkan d12e1af pada magangkuy. Buka /simulasi-internal dan /kampus di tab yang sama. Gunakan data contoh. Antrean, verifikasi, keanggotaan, agregat dan audit memakai snapshot M12. Peran moderator dengan MFA dapat meninjau lowongan dan pengaduan. Izin tambahan campusAdmin diperlukan untuk keputusan kemitraan dan keanggotaan. Tab lama tanpa members tidak memiliki anggota contoh. Reset dengan menutup tab.

Pemeriksaan lokal pada salinan berkas yang diperlukan dari GitHub mencakup skrip dokumentasi, lint, typecheck, build, 36 tes Vitest dan 16 skenario Chromium M12–M13 di empat lebar. Belum menjalankan seluruh suite browser atau menguji perangkat fisik. Tinjau docs/API.md dan docs/QA.md. Tidak ada migrasi, layanan baru atau deploy. Rollback dengan membatalkan commit M13 dan menutup tab simulasi.

M14 berikutnya menangani kualitas. Pertahankan katalog terpisah dan CAMPUS_ENABLED nonaktif. CampusPort, MFA nyata dan isolasi basis data untuk jalur internal belum diuji di layanan nyata. Uji dengan data sintetis serta dua organisasi dan kampus sebelum aktivasi.

## M14 · Kualitas · 21 Desember 2026

Branch feat/m14-quality berangkat dari 0b1b367 di PR #3. Target tetap magangkuy. Tinjau dependensi PR #3 sebelum menggabungkan. Perubahan aplikasi terbatas pada pemuatan katalog dan penggunaan ulang urutan bawaan snapshot publik tetap. Jangan memakai cache ini untuk data privat atau sumber dinamis tanpa invalidasi. Perubahan lain meliputi pengujian, dependensi pengembangan, matriks CI, latihan restore dan evaluasi biaya. Tidak ada migrasi, provisioning, perubahan flag atau deploy. Rollback dengan membatalkan commit M14.

Lihat docs/QA.md untuk N01–08 dan docs/OPERATIONS.md untuk pemulihan serta biaya. Lint, typecheck, build, 40 tes Vitest, 119 Playwright, dua tes biaya, pemeriksaan dokumen dan Worker dry-run lulus lokal. Berikutnya lengkapi bukti staging N02/N04–07, pembaca layar dan zoom, Android fisik serta penawaran biaya wilayah pilot. M15 menunggu bukti tersebut dan persetujuan institusi. Pertahankan jalur produksi nonaktif.

## M14.2 · PostgreSQL · 21 Desember 2026

M13 dan M14 sudah digabungkan ke magangkuy. Basis M14.2 adalah 9496e33. Integrasi Clerk M14.1 ditunda selama gangguan. Migrasi 003 menambah 21 tabel dengan RLS, kebijakan per pemilik, proyeksi perekrut dan moderator serta transaksi pengajuan dan transisi. Lihat packages/db/003_domain.sql, docs/DATABASE.md dan docs/QA.md. SQL mengikuti 001–002. Tidak ada perubahan frontend, koneksi cloud, migrasi produksi, perubahan flag atau deploy.

Lokal lulus lint, typecheck, build, 41 tes Vitest dan pnpm test:postgres pada PostgreSQL 17.12. Dua koneksi menghasilkan satu pengajuan. Kegagalan outbox diuji di PGlite. Rollback skema diuji pada data sementara menggunakan packages/db/rollback/003_domain.sql. Untuk kembali ke aplikasi sebelumnya, pertahankan data 003 dan hentikan penulisan baru.

Berikutnya M14.3 dapat dimulai dengan adapter bookmark dan lamaran eksternal per pemilik, validasi sesi melalui adapter uji, pemetaan versi dan idempotensi. Lanjutkan integrasi Clerk saat akses pulih. Jangan memakai identitas browser sebagai otorisasi. Aktivasi jalur internal, storage, pekerja notifikasi dan pilot tetap menunggu validasi layanan nyata.

## M14.3 · API akun · 21 Desember 2026

Basis 54fc7d9 dari PR #6. Branch feat/m14-3-personal-api bergantung pada 003. Tinjau PR #6 lebih dahulu. Lihat apps/api/src/personal.ts dan personal-store.ts, packages/contracts/personal.ts, migrasi 004_personal.sql dan docs/API.md. Bookmark, lamaran eksternal, catatan, arsip serta riwayat memakai transaksi PostgreSQL per pemilik. Tidak ada migrasi cloud, perubahan data nyata, aktivasi flag atau deployment.

Lokal lulus 44 tes Vitest, tiga skenario tambahan dengan PostgreSQL 17.12 lewat TLS, dua penulis bersamaan, rollback, lint, typecheck, build dan Worker dry-run. Tes browser tidak diulang lokal. Untuk rollback layanan, nonaktifkan PERSONAL_ENABLED. Risiko rollback skema ada di docs/DATABASE.md.

Selanjutnya hubungkan katalog database dan UI akun setelah sesi tersedia. Jangan menyamakan ID contoh dengan ID produksi atau memindahkan isi tab otomatis. Edit metadata eksternal, agregasi dashboard, adapter dokumen, pengingat, pembersihan request_keys dan layanan mitra tetap pekerjaan lanjutan. M14.1 menunggu akses Clerk. Jalur internal dan pilot tetap nonaktif.

## M14.4 · Dokumen privat · 21 Desember 2026

Branch feat/m14-4-private-documents berangkat dari 5d9d882 PR #7. Urutan tinjau #6, #7, lalu M14.4 ke magangkuy. Lihat apps/api/src/document-store.ts, documents.ts, migrasi 005, ADR-07 dan tests/documents-pg.test.ts. Reservasi, unggah sekali, revisi, karantina, tiket unduh dan pencabutan tersedia di API. UI tetap simulasi. DOCUMENTS_ENABLED mati secara default.

Lokal lulus 44 tes Vitest dan empat tes integrasi PostgreSQL TLS dengan uji rollback. Lint, typecheck, build dan Worker dry-run lulus. R2 diemulasi Miniflare, identitas dan pemindai sintetis. Browser tidak diuji ulang lokal. Tidak ada deploy. Untuk rollback matikan flag dan pertahankan skema.

Berikutnya siapkan rekonsiliasi objek yatim dan pembatasan laju. Setelah akses tersedia, uji Clerk, bucket privat dan pemindai terisolasi di staging sebelum menyambungkan UI akun. Katalog persisten dan akses perekrut masih terpisah.

## M14.5 · Kuota dan pembersihan dokumen · 21 Desember 2026

Branch feat/m14-5-document-maintenance berbasis ee70366 PR #8 yang CI-nya lulus. Urutan tinjau #6, #7, #8 lalu M14.5 ke magangkuy. Migrasi 006 menambahkan penghitung per akun dan sumber, antrean dan fungsi pemeliharaan. Worker terpisah di apps/api/src/document-maintenance.ts. Lihat ADR-08 dan docs/OPERATIONS.md untuk konfigurasi, asumsi retensi dan penghentian.

Lokal lulus 44 tes utama, 4 tes integrasi PostgreSQL TLS, fixture SQL, rollback, lint, typecheck, build dan dry-run kedua Worker. Browser tidak diuji ulang lokal. Identitas dan pemindai sintetis, R2 lokal. Belum deploy atau mengaktifkan jadwal. Objek tanpa metadata tetap perlu rekonsiliasi manual.

Selanjutnya siapkan katalog persisten dan pemetaan ID untuk alur akun. Sebelum aktivasi dokumen verifikasi Clerk, pemindai, sumber edge, kapasitas antrean, kuota kampus dan kebijakan retensi di staging. Untuk rollback hentikan pemicu dan matikan fitur dokumen.

## M14.6 · Konsolidasi backend · 21 Desember 2026

Urutan merge ke main adalah #6 (3017f11), #7 (33cd4b1), #8 (cf8429c), #9 (4aa2bd9). Kode SQL, API personal, versi dokumen, kuota dan pemeliharaan kini satu basis. UI masih simulasi. Clerk, API akun, penyimpanan privat dan pemicu pemeliharaan tetap nonaktif. Tidak ada migrasi atau deploy ke lingkungan nyata.

Periksa tests/bridge.test.ts dan packages/db/test-postgres.sh untuk batas permintaan, respons biner serta cluster uji. Jalankan pnpm check, pnpm test:postgres dan pnpm worker:check. Rollback perubahan konsolidasi dengan revert commit integrasi saja. Jangan jalankan rollback SQL pada data nyata. Lanjutkan katalog persisten M14.7 dengan UUID database terpisah dari ID simulasi. Penugasan perekrut pada posisi baru masih memerlukan alur eksplisit.

## M14.7 · Fondasi baca katalog

Basis e5aab42. Migrasi 007 dan catalogPage tersedia untuk pengujian backend. Lihat docs/DATABASE.md. Uji PostgreSQL memakai UUID hasil katalog yang sama dengan bookmark akun. Belum ada perpindahan UI. Tahap selanjutnya lengkapi metadata bidang, keahlian, kompensasi dan tanggal WIB aktual, lalu sambungkan filter dan detail HTTP. Pertahankan ID simulasi terpisah dan jangan mengaktifkan akun atau memigrasikan data sesi otomatis.

## M14.7 · Integrasi katalog

Basis 1ad632e. Migrasi 008, pembaca PostgreSQL, API daftar dan detail, filter UI, pembaruan tenggat WIB dan kanal pendaftaran eksternal tersedia. CATALOG_ENABLED tetap mati secara bawaan. Gunakan docs/API.md dan docs/DATABASE.md sebelum uji staging. Uji browser memakai respons sintetis, tes personal-pg memakai cluster sementara. Tidak ada migrasi cloud atau pemindahan bookmark. Langkah berikutnya M14.8 untuk penugasan perekrut.

## M14.8 · Penugasan perekrut

Basis 1c4b0fe. Admin simulasi dapat mencari posisi dan perekrut, menyaring posisi tanpa perekrut, memberi dan mencabut akses disertai alasan dan audit. Lihat README dan docs/QA.md. Kontrak HTTP diuji dengan CampusPort uji. Migrasi 009 menyediakan operasi SQL terpisah. Belum ada koneksi produksi dari portal kampus ke PostgreSQL. Jangan mengaktifkan Clerk, memindahkan sesi demo atau menjalankan migrasi cloud tanpa arahan.

Berikutnya sambungkan adapter kampus dan mitra menggunakan identitas terverifikasi, uji pencabutan lintas sesi dan pastikan penangguhan organisasi membatalkan akses lama setelah aktivasi ulang. Pertahankan batas pilot katalog sampai paginasi dan filter dipindahkan ke SQL. Untuk membatalkan fitur, kembalikan perubahan aplikasi dulu lalu ikuti docs/DATABASE.md.

### M14.8 · Integrasi tulis PostgreSQL

Basis c23f56a. PATCH penugasan dapat menggunakan assignment-store langsung melalui TLS saat CampusPort tidak dipasang. Jalankan pnpm test:postgres untuk alur HTTP ke SQL. Hanya verifier tepercaya yang boleh menetapkan identity.mfa. Verifier bawaan tidak menetapkannya. Antrean, portal akun dan sinkronisasi kandidat lintas sesi tetap memerlukan integrasi identitas dan pembacaan data kampus. Tidak ada perubahan pengaturan cloud.

## M14.9 · Jalur data

Basis 9347692. Lihat migrasi 010–011 dan docs/API.md. Katalog memuat 18 hasil per halaman. Jalur baca PostgreSQL untuk admin, perekrut dan mahasiswa memakai pemeriksaan sesi per permintaan. Jangan hubungkan identitas contoh ke akun. Supabase Storage dan Sentry hanya diuji dengan transport simulasi. Clerk, migrasi cloud, scanner nyata dan deployment tetap tertunda.

### M14.9 · Staging dan ruangan akun

Basis b1d043d. Perubahan kedua menambah antarmuka akun, berkas bootstrap staging, dry-run Worker staging, bukti layar dan bab 02, 03 serta 11 di docs/handbook. Hak sesi diambil melalui window.magangkuySession, yang hanya dipasang oleh pengujian saat ini. Jangan menyimpan token di URL atau sessionStorage.

| Komponen | Tingkat bukti |
|---|---|
| PostgreSQL Supabase | Staging magangkuy-demo di Singapura, bootstrap role dan migrasi 001–012 diterapkan, seed 25 posisi, 24 terlihat, 4 hasil SQL, 6 di halaman kedua |
| Storage | Bucket magangkuy-private privat, PDF saja, 5 MiB, kosong. Transport diuji dengan respons sintetis. Belum ada transfer nyata |
| Hak dan audit | Skema mk tertutup untuk anon dan authenticated. Runtime tidak memiliki hak langsung ke identities, perubahan assignments atau penghapusan audit. Sebelas tabel internal memakai RLS tanpa kebijakan langsung. Akses layanan melalui jalur terbatas |
| Portal akun | Baca mahasiswa, tim kampus, kandidat dan tulis penugasan diuji terpisah antara browser dan HTTP PostgreSQL. CRUD lowongan serta pengajuan dari UI simulasi tetap lokal |
| Workers dan Sentry | Konfigurasi Worker diuji tanpa deploy. Pengiriman envelope diuji memakai transport tiruan. Belum ada penerimaan Sentry, bukti MFA nyata atau pemindai produksi |

Berikutnya siapkan login PostgreSQL aplikasi terpisah melalui pengelola rahasia, batasi ingress staging, uji Worker lewat TLS, integrasikan penyedia identitas setelah diizinkan serta lakukan uji storage dan observabilitas sintetis. Jangan menjalankan ulang bootstrap, seed atau membuat proyek duplikat. Tidak ada data mahasiswa sungguhan. Lihat docs/OPERATIONS.md untuk penghentian fitur dan pemulihan.

Pemeriksaan staging menemukan 28 dari 28 tabel mk ber-RLS. Migrasi 012 sudah terpasang dan ekspresi self serta edit_self diverifikasi lewat pg_policies. Laporan performa pertama setelah migrasi masih mencantumkan dua auth_rls_initplan. Tunggu pemindaian baru dan periksa EXPLAIN dengan role runtime. Tinjau 23 foreign key tanpa indeks khusus dan 17 indeks belum terpakai memakai beban representatif sebelum mengubah indeks.

### Pemeriksaan akhir M14.9

Basis ae1ba46. Katalog menandai pemuatan sejak teks pencarian berubah. Tes menunggu respons kueri SQL dan penutupan dialog. Setelah satu timeout pada 390 px, skenario ini lulus 12 kali pada 320, 390 dan 1440 px. Periksa CI pada commit terbaru untuk matriks lengkap.

Sesi pengelola Supabase menolak SET ROLE mk_runtime. Pemeriksaan hak memakai metadata dan pengujian PostgreSQL sementara. EXPLAIN untuk predikat identitas secara terpisah menunjukkan InitPlan dan pemakaian users_pkey. Ini belum menguji sesi runtime di staging. Jangan memberikan hak tambahan ke konektor untuk melewati batas itu. Gunakan login aplikasi khusus saat menghubungkan Worker.

## M14.10 · Integrasi staging terbatas

Audit awal menemukan bahwa konfigurasi staging sebelumnya memasang seluruh API, portal PostgreSQL baru mendukung pembacaan dan pengujian transport penyimpanan terpisah dari pengujian PostgreSQL. Urutan perbaikan mencakup pemisahan Worker, peran pembaca, migrasi transaksi internal, pengujian gabungan dan validasi konektivitas.

- Supabase menerima 013 dan staging/demo_catalog.sql. Peran mk_runtime dapat menjalankan mk.internal_request. Pembaca mk_catalog_demo tidak memiliki izin itu. Login sementara sudah dicabut, kata sandi dihapus, nol sesi tersisa dan DATABASE_URL dihapus dari Worker setelah percobaan koneksi PostgreSQL menghasilkan 503.
- [Demo publik](https://magangkuy-staging.mlar.workers.dev/jelajah) membaca Supabase melalui HTTPS dengan kunci publishable. Worker memakai DEMO_SOURCE=supabase_https. Versi aplikasi menampilkan penanda data contoh. Pratinjau Cloudflare nonaktif. Verifikasi browser mencakup 18 + 6 posisi, empat hasil SQL dan detail. SQL memverifikasi 24 ID unik, nol draf, serta anon tanpa akses skema mk. Mode fixture terpisah berisi 12 posisi. Tidak ada peralihan otomatis.
- Demo UI lokal diuji di 390 dan 1440 piksel. Simulasi berjalan di browser. Aktivasi Clerk ditunda. Jalur tulis internal hanya tersedia di API lengkap dengan flag khusus. Belum ada integrasi formulir akun langsung.
- Tes gabungan dokumen memakai transport Storage tiruan. Uji bucket langsung, pemindai riil, Sentry, beban representatif, pemulihan staging serta persetujuan kampus masih terbuka. Larang data mahasiswa dan dokumen asli.
