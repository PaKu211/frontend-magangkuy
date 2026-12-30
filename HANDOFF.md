# Serah terima Magangkuy · Tersimpan

## F05 · Pilah simpanan

[Halaman Tersimpan](README.md#pilah-simpanan-sebelum-melamar) memisahkan lowongan berdasarkan keberadaan catatan Lamaran, termasuk tahap persiapan dan arsip. Parameter progress mempertahankan kelompok setelah kembali dari detail. Simpanan yang tidak termuat dihitung terpisah dan dapat diperiksa lagi tanpa mengubah catatan.

[Uji T05](docs/QA.md#t05--pilah-simpanan) dan regresi kombinasi filter lulus 12 kasus Chromium pada 320, 390, 768 dan 1440 px. Node 18 lulus, Vitest 116 lulus dan satu dilewati. Typecheck, build, lint tanpa error, pengemasan publik lokal dan pemeriksaan dokumen serta keamanan lulus. Belum diuji dengan akun produksi atau peramban lain. Tidak ada perubahan API, skema, aktivasi AI atau deploy. Rollback dengan mengembalikan commit antarmuka.

## N07 · OpenRouter gratis

[Mode openrouter-free](docs/AI-PROVIDERS.md#openrouter-gratis) tersedia untuk enam tugas teks dengan harga maksimum nol dan batas 20 panggilan per hari UTC. 23 pemeriksaan AI lulus tanpa kunci nyata. Suite aplikasi lulus 18 tes Node dan 116 Vitest dengan satu dilewati. Panel simulasi lulus di Chromium pada lebar 320, 768 dan 1440 px. Lint, build, simulasi Worker dan migrasi lokal lulus. Konfigurasi rilis tetap Keenable. Sebelum aktivasi, pastikan secret khusus tersedia, terapkan 0007 pada D1 target dan verifikasi kualitas serta biaya di Activity. Tidak ada perubahan produksi. Kembalikan AI_PROVIDER ke keenable untuk rollback.

## N07 · Pilihan penyedia AI

[Petunjuk konfigurasi dan rollback](docs/AI-PROVIDERS.md) mencakup enam tugas teks lewat Keenable atau Chat Completions. Pencarian tetap memakai Keenable. Jalankan `pnpm check:ai` untuk konfigurasi lokal dan `pnpm test:ai` untuk [uji integrasi](docs/QA.md#n07--adapter-ai). Worker membutuhkan redirect manual pada tanggal kompatibilitas ini. Jangan mengikuti pengalihan endpoint.

20 pemeriksaan AI lulus dengan layanan simulasi, termasuk Miniflare dan D1. Chromium menguji panel di tiga lebar. Pembacaan sumber publik Grab, Bosch dan Carousell berhasil tanpa meneruskannya ke penyedia model. Belum ada uji harga, latensi atau kualitas model nyata. Bawaan tetap Keenable. Tidak ada perubahan layanan produksi, secret atau migrasi jarak jauh. Terapkan 0007 di lingkungan target sebelum mengaktifkan mode chat. Pertahankan tabel penghitung saat rollback.

Lint tanpa error, typecheck, build, check:public, pemeriksaan dokumen dan keamanan lulus. Pengujian paralel sempat mengalami timeout. Saat dijalankan terpisah, pnpm test lulus 17 tes Node dan 114 Vitest dengan satu dilewati. Chromium lulus 253 kasus awal dan empat kasus yang diulang satu per satu, 40 dilewati.

## F10 · Notifikasi dan kalender

Di /notifikasi, **Ingatkan lagi** menjadwalkan satu pengingat baru sekaligus menandai pesan lama dibaca dalam satu penyimpanan. **Ekspor ke kalender** membuat file iCalendar lokal dari jadwal mendatang yang dipilih. Nama posisi dan perusahaan bersifat opsional. Tidak ada sinkronisasi perubahan dengan kalender eksternal. Lihat [langkah pengguna](README.md#atur-pengingat-lanjutan) dan [uji](docs/QA.md#t10--ingatkan-lagi).

Uji terarah core dan calendar 25/25, Chromium 18/18 pada 320, 768 dan 1440 px, typecheck, build publik, simulasi pengemasan Worker serta pemeriksaan dokumentasi lulus. Parser icalendar 7.3.3 membaca dua acara sintetis, alarm, karakter multibita dan waktu tengah malam WIB dengan benar. Belum diuji di aplikasi kalender ponsel asli. Tidak ada migrasi, deploy atau perubahan layanan login. Rollback dengan mengembalikan commit fitur.

## F01-P · Clerk Production aktif

Worker publik versi `eeea5abe-0463-4fa6-8749-087fce599c08` menerima 100% trafik setelah penambahan binding CLERK_PUBLISHABLE_KEY. Versi sebelum perubahan adalah `a45ca85f-a4c9-4b62-b4aa-3a71857cd09a`. Tidak ada perubahan DNS atau migrasi data. Periksa akun yang hanya memakai Clerk sebelum mengembalikan versi lama.

CNAME DNS only, Frontend API, JWKS, opsi login dan halaman masuk lulus. Chromium memuat formulir produksi dan mencapai Google. Google mengembalikan 400 invalid_request karena client_id tidak ada. Lengkapi [koneksi Google](docs/PUBLIC-OPERATIONS.md#clerk-dan-google) lalu jalankan `pnpm check:google` dan uji dengan akun yang disetujui. Browser juga melaporkan pemblokiran CSP untuk CDN Clerk Protect serta analitik. Periksa kompatibilitasnya saat uji masuk dan daftar lengkap.

## Riwayat sebelum aktivasi Clerk dan Google

Branch GitHub `feat/service-readiness` sudah memuat setup `d53c959`. Ikuti [urutan aktivasi](docs/PUBLIC-OPERATIONS.md#pemeriksaan-tanpa-login). Pemeriksaan sebelum aktivasi menerima Worker tanpa kunci, tetapi tetap memeriksa Google dan konfigurasi penyedia. Pemeriksaan lengkap wajib lulus sebelum tes browser produksi berjalan.

Pada pemeriksaan ini, zona Cloudflare memiliki wildcard dan belum memiliki CNAME frontend Clerk. Frontend API dan JWKS mengembalikan 521, rute masuk publik 404. Google langsung nonaktif. Tunggu nilai record resmi dari Clerk Production dan selesaikan koneksi Google dengan klien OAuth milik proyek. Jangan menyalin kunci development ke Worker utama. DNS, Worker, dan data pengguna tidak diubah.

Uji Node 14/14 lulus. Chromium di uji.magangkuy.xyz memuat Clerk dan mencapai Google tanpa masuk. Ada pesan CSP untuk analitik Cloudflare saat pengujian. Login, callback dan akses D1 di produksi belum teruji. Untuk membatalkan perubahan alat uji, kembalikan commit pemeriksaan Clerk.

## Setup layanan publik dan pemulihan akun

Basis branch lokal `feat/service-readiness` adalah `origin/work` di `131c351`, termasuk 11 commit setelah merge PR #24. Commit `303fc76` membawa perbaikan pemulihan dari `35a5c37` dengan tetap memakai helper login dan daftar dari work. Ikuti [panduan setup](docs/SETUP.md). Rilis Worker publik tidak diubah.

- Monitor uptime Sentry aktif untuk GET health publik setiap lima menit. Pemantauan bisa dihentikan dari menu Uptime di Sentry. Tidak ada perubahan paket. D1 publik cocok dengan konfigurasi dan enam migrasi tercatat. Supabase demo sehat dengan 30 tabel mk. Staging lulus 12 permintaan. Satu ringkasan publik mengembalikan HTTP 200, kemungkinan dari cache.
- Instalasi terkunci dan simulasi deploy lokal lulus. D1 lokal menjalankan enam migrasi dan uji akun lintas perangkat. Worker lokal menerima 503 dari jalur katalog langsung di lingkungan Cloud. Gunakan `pnpm dev:snapshot` untuk 10 posisi yang tersedia saat pemeriksaan. Uji pemulihan akademik 12/12 dan login simulasi 6/6 lulus pada Chromium 320 dan 768 px. Tes Node 13 lulus dan Vitest 103 lulus, satu dilewati.
- Pemeriksaan layanan biasa lulus, mode ketat gagal sesuai kondisi saat ini. Instance Clerk Production belum tersedia, DNS frontend belum ada dan token Worker untuk penerusan email tidak tersedia di proses lokal. Rotasi Keenable masih perlu akses organisasi. Tidak ada migrasi remote atau perubahan konfigurasi login. Untuk membatalkan alat lokal, kembalikan commit setup dan hentikan server.

## Riwayat rilis publik

Tambahan F01-P. Gunakan `pnpm check:clerk` dan [langkah Google](docs/PUBLIC-OPERATIONS.md#clerk-dan-google). CNAME Clerk belum ada, wildcard aktif. [Pilot Clerk](https://uji.magangkuy.xyz/masuk-clerk) dan [simulasi email](docs/STUDENT-EMAIL.md) aktif di Worker uji dengan PILOT_DB terpisah. Google mencapai halaman masuk. Uji persetujuan dan sinkronisasi dengan akun Google masih diperlukan. MX dan SPF khusus mhs.magangkuy.xyz aktif. Tidak ada pembelian lisensi.

**Rilis publik aktif** di [magangkuy.xyz](https://magangkuy.xyz/jelajah). Baca [panduan operasi](docs/PUBLIC-OPERATIONS.md), [versi dan rollback](docs/PRODUCTION-READINESS.md) serta [QA](docs/QA.md). Aplikasi publik memakai D1 sampai migrasi 0006, Wrangler 4.177.0 dan Keenable auto dengan secret organisasi. Dukungan sponsor dijelaskan di [README](README.md#asisten-magang). Jaga pemisahan dari staging dan PostgreSQL akademik.

F01-P mencakup [penerusan Gmail](docs/STUDENT-EMAIL.md). Worker surat terpisah dan aturan literal diuji dengan satu alias sementara yang telah dibersihkan. ROUTING_API_TOKEN terpasang dan aktif. Izin baca aturan zona berhasil. Izin daftar alamat tujuan akun masih ditolak 403 kode 10000. Uji ulang masih gagal pada versi publik a45ca85f. Gunakan pemeriksaan baca terpisah `node tools/check-routing.mjs` di lingkungan penyimpan token sebelum menguji aktivasi lagi.

F01-P memakai nama pengguna atau email dengan sandi serta opsi passkey. Uji Resend produksi dengan simulator berhasil untuk verifikasi, reset, dan ringkasan atas permintaan. Kunci pengiriman pertama dicabut setelah rotasi. Kunci Keenable yang sebelumnya berada di vars telah dipindahkan ke secret. Jadwalkan rotasi kunci tersebut di organisasi penyedia.

**Pekerjaan terbuka** berupa instance Clerk production dan Google OAuth. Pengujian form development dan pertukaran token sintetis sudah dilakukan terpisah. Endpoint frontend Clerk produksi masih 521 saat diperiksa. Jangan mengaktifkan kunci uji pada domain publik. Selama konfigurasi belum siap, pengguna tetap dapat memakai akses lama.

Basis `work` dan `origin/main` lokal di `0c51665` (merge PR #24). [Roadmap](docs/ROADMAP.md) dan [kesiapan produksi](docs/PRODUCTION-READINESS.md) memisahkan pekerjaan lokal dari verifikasi layanan.

- F01/F04 · Jalur masuk dan daftar mempertahankan UUID publik. Batal masuk menuju detail pada origin katalog. Tautan eksternal dan formulir internal menutup saat melewati tenggat.
- F05/F06 · Daftar simpanan unik, posisi gulir saat kembali, pengujian klik ganda, 503, koneksi putus saat melepas, hitungan dan riwayat.
- F14/F18 · [Keenable](README.md#kurasi-lowongan-dengan-keenable) untuk kurasi melalui proses operator dengan batas lokal bulanan dan tanggal akhir UTC opsional. Admin meninjau JSON sebelum publikasi. Uji endpoint publik tanpa kunci mengembalikan lima hasil HTTPS. Kunci organisasi, saldo dan masa aktif belum terverifikasi. Tidak ada pengiriman data mahasiswa.
- [Uji lokal](docs/QA.md) memakai Chromium sistem 320 dan 768 px. Enam kasus mode akun dengan Clerk tiruan dan 36 kasus katalog, publikasi serta ruang akun lulus. Vitest 93 lulus dan satu dilewati. Empat tes Keenable, lima tes Python biaya dan konfigurasi privat, typecheck, pemeriksaan dokumen dan keamanan lulus. Lint 26 peringatan dan 7 info. Audit dependensi tidak menemukan kerentanan yang diketahui. Build standar dan tiga dry-run Worker lulus. Bundle standar tidak memuat formulir Clerk tiruan maupun kunci Keenable.

Lanjutan prioritas adalah uji A–B–A dengan Clerk development yang disetujui, lalu MFA dan verifikasi institusi. Belum ada migrasi, aktivasi kredit organisasi, deployment akun baru atau persetujuan penggunaan data mahasiswa. Uji terarah belum mencakup browser lain atau PostgreSQL eksternal.

## Riwayat 28 Desember 2026 sebelum merge

## M18.3 · F04–F05 · Pemulihan lowongan setelah sesi berakhir

PR #24 sudah masuk main di `0c51665`. Catatan OPEN di bawah adalah riwayat sebelum merge. Branch lokal `feat/m18-bookmark-recovery` memisahkan UUID dari URL dan data lowongan di katalog. Saat katalog gagal, tautan masuk tetap membawa UUID valid saja. Pengguna dapat memuat ulang katalog tanpa menutup formulir profil. Tombol simpan tetap memerlukan lowongan dari katalog persisten. [Langkah uji](docs/QA.md#m183--pemulihan-pilihan-dan-simpanan).

Uji lokal dengan data sintetis di Chromium 320, 768 dan 1440 px mencakup 18 kasus. Sebanyak 16 lulus pada putaran pertama. Dua tes profil melewati batas waktu saat pemuatan dan lulus saat dijalankan ulang dengan satu worker. Ketiga kasus pemulihan baru langsung lulus. Tes unit dan integrasi mencatat 88 lulus dan satu dilewati. Lint selesai dengan 26 peringatan dan tujuh info. Build dengan flag ruang kerja aktif dan build default lulus.

Belum ada perubahan API, migrasi, konfigurasi cloud atau deploy. Verifikasi berikutnya memerlukan dua akun uji Clerk yang disetujui untuk menguji callback dan pemulihan bookmark dengan layanan asli. Untuk rollback, kembalikan commit M18.3.

## Riwayat M18.2

Mulai dari [status per lingkungan](docs/PRODUCTION-READINESS.md). M18.1 (F04–F06) sudah di staging. M18.2: jalur masuk ulang mempertahankan hanya ID UUID lowongan dan membuang parameter/fragmen lain. Perubahan di `apps/web/src/listing-route.ts`, `auth.tsx`, `workspace.tsx`; uji sintetis: 10/10 kasus ruang akun pada 320/768 px, 88 unit/integrasi lulus dan 1 dilewati. Build flag aktif dan build default lulus; lint keluar 0 dengan 26 warning/7 info. Review independen tidak menemukan blocker. Commit `8d6afe4` sudah dipush ke `feat/open-agentic-web`; pembaruan dokumentasi `761fbe6` juga sudah dipush dan remote terakhir terverifikasi pada SHA tersebut. PR #24 masih OPEN; checks `skipping`. M18.2 belum ada di staging. Belum ada login Clerk nyata atau deploy Worker akun. Selanjutnya: verifikasi login hanya pada lingkungan dan akun uji yang disetujui; tidak ada konfigurasi Clerk atau cloud yang diubah.

V4.4 · F03/F04: [bandingkan dua posisi](docs/RELAY-HANDOFF.md#bandingkan-dua-posisi). Sematan hanya di halaman aktif. Uji lokal terpisah dari bukti staging V4.3 berikut.

Materi demo: [panduan Inggris dengan tangkapan layar](docs/RELAY-DEMO.md). Alur manual diverifikasi di staging `4f9a64f`; materi ini tidak memerlukan deploy baru.

V4.3 · F03/F04: daftar menampilkan selisih durasi sebelum posisi dibuka. Uji filter target, pemulihan hasil kosong dengan keyboard dan privasi checklist di `tests/fit-relay.e2e.ts`. Lihat [alur demo](docs/RELAY-HANDOFF.md) sebelum rilis.

V4.2 · F03/F04: tombol Bagikan perbandingan membuat tautan dari posisi contoh, durasi dan bahasa. Jika penyalinan otomatis gagal, pilih teks tautan. Beranda membuka demo Indonesia. Rincian pengujian dan batas rilis ada di [panduan Relay](docs/RELAY-HANDOFF.md).

V4.1 · F03/F04: `pnpm build` lalu `pnpm test:relay` menguji izin lintas origin (`localhost` → `127.0.0.1`) dengan graf asli dan model skrip, termasuk penolakan tanpa kontak. Ini bukan penerbit independen. Staging V4 `7d1b790` lulus pemeriksa resmi `--scripted-only` dan CI. Perubahan V4.1 terbatas pada Vite lokal, tes dan dokumentasi.

V4 · F03/F04: `magangkuy_planner` membedakan nama jaringan dari rute `/relay` agar pemeriksa tidak membuka katalog `/`. Integrasi yang menyebut nama jaringan lama harus memperbarui referensinya. `relay_guide` dapat meminta `evidence_review` memeriksa informasi yang hilang atau bertentangan tanpa alat tambahan. Panel aktivitas menampilkan status panggilan terakhir, bukan bukti akurasi. Tiga jaringan pendamping tetap satu penerbit. Uji `tests/peers.e2e.ts` memakai respons skrip lokal, tanpa biaya. Uji resmi lokal `node conformance/check_site.mjs http://127.0.0.1:3000/relay --local-site --scripted-only --chrome <chromium>` lulus dari checkout penyelenggara. P2 belum diuji: hanya jalankan satu permintaan sintetis dengan kuota yang disetujui, tanpa pengulangan otomatis.

Relay F03/F04: `tests/fit-relay.e2e.ts` menguji pencarian kata kunci Indonesia/Inggris (contoh `remote SQL`), keahlian lokal, checklist per posisi dan draf pertanyaan tanpa pengiriman. Pilihan tidak masuk ke `read_comparison`, hilang saat muat ulang. Tenggat kosong berarti belum diketahui, bukan kedaluwarsa. Tidak ada migrasi atau biaya model.

**Mulai dari [serah terima Relay](docs/RELAY-HANDOFF.md)** untuk F03/F04/F07. Catatan ini mendahului merge PR #24. Pemeriksaan resmi staging dengan model skrip lulus. Pengujian sesi dan inferensi nyata belum selesai. Login aplikasi dan konektor admin berbeda. Belum submit Devpost.

ADR Relay 2026-12-27: gunakan runtime browser referensi alih-alih agen server untuk interoperabilitas. `apps/web/public/relay-runtime` salinan utuh Apache-2.0 dari cognizant-ai-labs/agentic-web commit a5efcf59148eebb7f37a97874532f9f6d03637df, examples/guesthouse_agentified/runtime, dikecualikan dari format Biome. Aksi read_comparison hanya baca. Benchmark lokal tanpa permintaan LLM: 12 minggu vs target 12 dan 16, periksa status pembimbing tidak diketahui; batas biaya proyek nol, model pilihan pengguna dapat berbayar. Jangan gunakan data pribadi. Batalkan dengan mengembalikan perubahan branch, tanpa migrasi.

## 25 Desember 2026

Riwayat akses uji: permintaan awal berstatus `pending` (#22). Pembaruan #23 mencatat membership `campus_admin` aktif di Kampus Contoh, `approved_by=NULL`, MFA belum aktif. Aksi organisasi tetap memerlukan faktor kedua yang baru. Ini bukan mandat institusi.

M17.4 · Portal organisasi di Worker akun uji versi `127a082a-4d83-425f-b4dd-6b2213173045` 100%. Role + membership + MFA wajib. Uji 87 lulus/1 opsional dilewati, PostgreSQL 1+15, Chromium 20/20, 13 fungsi remote terbatas, akun Clerk biasa ditolak pada lima rute. Uji penolakan ini mendahului aktivasi membership contoh di #23. Produksi masih perlu domain, instance Clerk produksi, DB institusi, penetapan operator dan uji MFA positif. Rollback dan langkah aktivasi di docs/OPERATIONS.md dan docs/CLERK-ROLES.md.

M17.3 · Worker `magangkuy-accounts` aktif, 100% versi `73691346-0e40-41f8-b361-0f3200e03b52`. Semua akun Clerk development dengan email terverifikasi dapat mengakses data sendiri. JWT memerlukan `mk_verified` boolean true dan azp khusus. Tidak ada hak organisasi otomatis. Koneksi edge melalui host virtual `.workers.alt` dan Hyperdrive verify-full berhasil. Dua akun sintetis Clerk, urutan A–B–A, telah membuktikan isolasi dan persistensi bookmark, lamaran, riwayat serta dasbor. Dokumen, portal organisasi, impor dan telemetri Worker akun nonaktif. Sentry hanya di staging. Lihat operasi dan QA sebelum rilis ulang. Belum untuk data mahasiswa nyata.

M17.2 · Build akun privat dan isolasi riwayat. `python3 -B tools/check_private.py --account` lulus dengan kunci publik Clerk development, metadata Hyperdrive aktual, aset sementara dan origin cadangan nonroutable. Tidak ada deploy privat. `pnpm test:postgres` lulus (1 Worker + 15 native, restore dan rollback) dengan JWT sintetis; database Worker diklon terpisah supaya tidak mencemari fixture native. Bookmark, status lamaran dan dasbor pulih setelah pergantian sesi akun yang sama; akun lain tidak dapat membaca riwayat. Chromium demo/akun di 320 dan 1440 lulus dengan keyboard. Metadata `cf hyperdrive list` dan `get` mengonfirmasi `mtls.sslmode=verify-full` dengan CA. Validator kini menolaknya bila mode atau referensi CA tidak sesuai. Access masih nol aplikasi, grup dan kebijakan. Selanjutnya: sediakan akses privat terautentikasi, buktikan koneksi TLS dari Worker, uji dua akun Clerk development sungguhan sampai DB. Jangan membuka API personal pada demo.

M17.1 · Clerk development di /masuk dan verifikasi JWT read-only. Binding CLERK_ISSUER dan SENTRY_DSN disetel melalui cf; publishable key hanya untuk build main. Event Sentry via proksi kode tetap dengan pembatasan edge. Uji terarah 13/13 dan dry-run staging lulus. Belum ada SSO, data privat atau sinkronisasi riwayat. PR #17 digabung b627d8f; CI 51754823191 lulus. Worker c257dbaf-44e6-4602-9b89-2c4c95c8caf0 100%. Chromium 390/1440: Clerk termuat, email dan Google tampil, Tab berfungsi, tanpa overflow. Sesi anonim 401, profil dan draf 404. Event sintetis ditolak 403; regresi POST aliran kosong mereproduksi kegagalan sebelum perbaikan. PR #18 digabung c37088c; Worker bc33b122-1c85-4fe0-a411-75b874bcfe8c 100%. Chromium mengirim POST nol byte tanpa cookie/otorisasi dan menerima 204. MCP Sentry menemukan tepat satu ui_exception pada release yang sama; email, ID pengguna dan URL kosong, IP jaringan Cloudflare tercatat. Jalankan tools/check-staging-login.mjs sesuai QA. Berikutnya: uji dua sesi Clerk development di layanan akun terisolasi; jangan aktifkan data pribadi di katalog.

## Status terbaru · audit layanan, profil dan identitas ITTS

### M16 · Edisi akademik 1.0.0 · 25 Desember 2026

Tujuan akhir: demonstrasi kelas, bukan produksi institusi. `docs/PRESENTASI.md`, PDF delapan slide, `/presentasi.html`, kamus kolom dan diagram seluruh 30 tabel serta 44 FK di `docs/SCHEMA.md`. Banner demo mengarahkan ke presentasi. Hanya Worker katalog staging mengaktifkan workers.dev. Akses API privat dan telemetri mati. Tes demo 18/18 pada 320 dan 1440, PDF delapan halaman. Periksa hasil merge, deploy dan `node tools/check-demo.mjs` sesudah rilis. Untuk rollback gunakan prosedur operasi; versi sebelumnya a4e6ef72-4c98-4a52-8bca-44694e5e5cd9. Tidak ada perubahan data atau skema M16.

### M15.1 · Sinkronisasi Supabase demo · 25 Desember 2026

PR #15 telah digabungkan pada a75800e, CI main dan Cloudflare Builds lulus; versi staging a4e6ef72-4c98-4a52-8bca-44694e5e5cd9 mendapat 100% trafik, tanpa domain aktif. Migrasi demo 015–019 diterapkan melalui MCP. Percobaan awal 017 bertabrakan pada catatan versi, dipastikan tidak terpasang sebelum diulang. Hitungan katalog dan tabel personal stabil. Audit SQL lulus, termasuk simulasi fungsi hilang; pemanggilan tanpa aktor ditolak untuk ekspor dan draf dalam transaksi rollback. SET ROLE ke login portal ditolak; tidak ada penambahan hak. Selanjutnya buktikan akses lewat konektor privat dan sesi Clerk development, bukan melalui kenaikan hak. Tidak ada aktivasi akun, pemusnahan atau data nyata.

### M14.27 · Pemisahan build staging dan preview · 25 Desember 2026

PR #15 menggabungkan pekerjaan hingga M14.26. GitHub Actions pertama lulus; Cloudflare Builds awal gagal karena perintah preview membaca konfigurasi default tanpa blok previews. Konfigurasi build staging kini menunjuk `wrangler.staging.jsonc` secara eksplisit untuk main dan preview. Preview hanya memakai fixture, limiter tersendiri dan semua fitur privat mati. Periksa hasil build terbaru dan versi aktif sebelum menyimpulkan deploy berhasil. CI kedua mendeteksi CLS 0,112 pada ponsel. Preload font lokal, posisi tombol tetap dan ruang filter saat memuat memberi CLS p75 0 pada lima kunjungan lab lokal, tanpa mengubah ambang. Versi staging sebelum merge `ea9e99e3-973e-4349-ba7f-c41d585dd015`. Tidak ada persetujuan produksi data nyata.

### M14.26 · T12 lintas komponen · 25 Desember 2026

Basis 867ebd6. `tools/test_scanner.py --worker` menjalankan clamd dengan basis sementara dan penanda sintetis. `apps/api/src/worker-pg.test.ts` menguji bundle workerd → R2 emulasi → binding pemindai via soket Unix → ClamAV dan status PostgreSQL melalui Hyperdrive lokal. Hasil: berkas bersih identik, tiket sekali pakai, pengguna lain ditolak, penanda terdeteksi, konektor mati tetap memblokir. `pnpm test:postgres` tanpa mesin dan runner dengan mesin masing-masing lulus 1 tes Worker + 15 tes native, restore dan rollback. Typecheck lulus. Lihat QA M14.26.

Tidak ada perubahan layanan aktif. Bukti ini tidak mencakup jaringan privat Cloudflare, Storage Supabase nyata atau sesi Clerk asli. Belum layak untuk data mahasiswa nyata.

### M14.25 · Worker lokal melalui Hyperdrive · 25 Desember 2026

Basis 8d49040. `apps/api/src/database.ts` membedakan binding dari URL langsung; koneksi langsung tetap verify-full. Sebelum perbaikan, bundle utama mengembalikan 503 untuk katalog persisten dan proksi dengan CA salah berulang melebihi 30 detik. Pengujian runtime di `apps/api/src/worker-pg.test.ts` kini lulus pada klaster sekali pakai, termasuk penolakan CA salah, sesi A/B dan ekspor privat. `pnpm test:postgres` 1 tes Worker + 15 tes native, restore, rollback dan upgrade lulus. `pnpm test` 85 lulus, satu integrasi ClamAV dilewati. Typecheck, lint (18 peringatan), tiga dry-run dan pemeriksaan binding privat lulus. Lihat ADR-11 dan QA.

Cloudflare CLI hanya mengonfirmasi konfigurasi target, bukan verifikasi TLS origin. Belum ada uji Worker remote, dua sesi Clerk nyata, penghubung pemindai privat atau persetujuan penggunaan data nyata. Tidak ada perubahan lingkungan aktif atau deploy pada tahap ini. Jangan mengaktifkan target demo untuk data nyata.

### M14.24 · Pemindai privat, sesi dan regresi lintas browser · 25 Desember 2026

Pada basis main 330146e, CI 51649777929 gagal 78 tes. Koreksi lokal: katalog 18 posisi, kontrol tracker dan beranda, tes penjadwal terisolasi, pratinjau HTTP WebKit, unggah byte yang sudah divalidasi dan tangkapan layar terpisah. Chromium empat lebar 168 lulus, Firefox/WebKit 38 lulus sebelum perluasan portal. Build privat 39/40 awal, setelah perbaikan PDF 6/6 dan portal/publikasi Firefox/WebKit 16/16. Ini hasil beberapa eksekusi lokal, bukan CI remote atau perangkat fisik. N01 p75 lab LCP 1016 ms, INP 120 ms, CLS 0,0292. N02 lokal 50 permintaan p95 198 ms tanpa 5xx, bukan beban staging 15 menit.

`apps/api/scanner.ts` dan `tools/clamd.conf`: ClamAV 1.5.5 nyata lulus T12 2/2 lewat soket Unix, basis resmi dengan penanda uji dalam salinan terpisah. Belum ada konektor Worker ke pemindai. `pnpm test` 84 lulus dan satu integrasi ClamAV dilewati (dijalankan lewat runner khusus). PostgreSQL 15/15 termasuk T11 dua JWT sintetis dan rollback. Lint 18 peringatan, build akun dan demo, typecheck, audit dan tiga dry-run lulus. Klaster interaktif kini sampai 016 tanpa restart. Belum terbukti dua sesi Clerk nyata; jangan mengakses akun pribadi. Supabase remote terakhir diketahui 014. `node tools/check-demo.mjs` menerima 404 pada health subdomain lama. Cloudflare menunjukkan deployment Wrangler 24 Desember 19:07 UTC, nol aplikasi Access. Jangan membuka workers.dev atau memasang data privat pada katalog. Belum ada persetujuan retensi, bukti ingest Sentry atau koneksi Hyperdrive nyata.

Pemeriksaan lanjutan: `python3 tools/check_private.py` lulus untuk satu Hyperdrive sintetis, login runtime, cache nonaktif dan dry-run Worker tanpa rute. Supabase MCP: RLS 30/30, bucket privat kosong dan dua fungsi 016/019 belum ada. Sentry staging tujuh hari: tidak ada hasil. Belum ada deploy, push atau perubahan remote untuk M14.24.

### M14.23 · Verifikasi integrasi lokal F11–18

Validasi pada klaster PostgreSQL sementara terpisah hingga 019. Perbaikan: constraint privasi menerima permintaan erase tanpa format, payload publikasi dan perubahan draf melalui cast text sebelum jsonb, AbortSignal formulir pengumuman, fixture JWT menjaga waktu penerbitan yang sedang diuji. `pnpm test:postgres` 15/15 termasuk uji HTTP pengumuman, restore dan rollback; `pnpm test` 83/83; typecheck dan lint lulus (18 peringatan). Build akun dengan tiga flag uji dan build demo lulus. Chromium sintetis: draf dan pencabutan akses 4/4 pada 320/1440, ruang kerja dan publikasi 8/8 pada 320. CI ditambah skenario F14. Dry-run tiga Worker dan pemeriksaan keamanan lokal lulus.

Belum final produksi. Belum membuktikan dua login Clerk nyata hingga database, verifikasi ulang F11 di browser, scanner nyata, seluruh matriks browser, beban dan CI remote. Tidak ada perubahan layanan atau klaster interaktif; 016–019 hanya diuji pada klaster sekali pakai. Sebelum pilot, periksa kebijakan retensi, persetujuan dan peran kampus.

### M14.22 · F14 tersambung di kode lokal · 25 Desember 2026

Melanjutkan M14.21: `packages/db/019_partner_drafts.sql` kini tersambung ke kontrak partner, portal-store, rute partner/campus dan `apps/web/src/listing-workspace.tsx` melalui `/portal`. Scope dari kemitraan aktif, draf dan penugasan awal, daftar pengajuan, keputusan dan alasan, versi, idempotensi serta audit. UI di balik VITE_INTERNAL_DEMO_ENABLED. Skrip `packages/db/test-postgres.sh` memasang hingga 019 dan rollback berurutan. Skenario T14 ditambahkan ke `tests/personal-pg.test.ts`. Petunjuk di API, DATABASE dan QA. Catatan 019 belum tersambung pada M14.21 adalah riwayat lama.

Belum menjalankan tes aplikasi, lint, typecheck atau build untuk M14.20–22. Belum menerapkan 016–019 ke klaster interaktif ataupun remote. Sebelum menyatakan final, validasi semua perubahan di database sementara terpisah, periksa protokol pemindai dan MFA, UI keyboard dan dua sesi nyata. Tidak ada deploy. Jangan mengganggu klaster interaktif atau membuka data nyata di demo.

### M14.21 · F12, F14–18 · pekerjaan berlangsung, belum diuji

Basis `main` 9f4083f; perubahan lokal kumulatif belum di-commit. F12 memperketat jawaban scanner JSON maksimal 1 KiB dan hanya `clean:true`; belum ada scanner nyata. F15–16: formulir lamaran, pilihan versi berkas siap dan keputusan pemilik/perekrut di balik `VITE_INTERNAL_DEMO_ENABLED` (sim-1, bukan kebijakan produksi). F17–18: `VITE_CAMPUS_REPORTS_ENABLED` untuk laporan, antrean, keputusan dan statistik. Migrasi 017 menyediakan resolusi dan agregat minimal lima orang. Migrasi 018 menambah koreksi dan penarikan pengumuman di `/publikasi`, memakai versi, MFA dan idempotensi. Konteks publikasi baru memerlukan migrasi 018. Skrip PostgreSQL sementara memasang sampai 018. Migrasi 016–018 belum diterapkan pada klaster interaktif, tetap di 015; demo remote tetap di 014. Jangan mengganggu klaster interaktif.

F14 belum selesai: `packages/db/019_partner_drafts.sql` dan rollback baru berupa draf, belum disambungkan ke API, UI, runner atau kontrak. Lanjutkan `mk.partner_workspace()`, `mk.pending_listings(uuid)`, `mk.partner_change(jsonb)` melalui `apps/api/src/portal-store.ts`, `apps/api/src/partner.ts`, `apps/api/src/campus.ts`. Operasi create perlu campus dan org, review perlu campus, reason dan version. Periksa konflik kepentingan dan otorisasi ulang sebelum perubahan. Perbarui QA dan kontrak. Pengujian aplikasi ditunda hingga tahap final; tidak ada hasil baru sejak M14.19. Verifikasi dahulu tipe dan lint, migrasi/rollback data lama, API negatif, sesi dua akun, scanner, keyboard dan browser. Tidak ada deploy.

### M14.20 · F11 · implementasi lokal belum diuji

Ekspor CSV/JSON, tanda terima dan pengajuan penghapusan tersedia dalam kode ruang kerja ber-Clerk. API memeriksa faktor pertama baru, pemilik dan masa unduh. Permintaan penghapusan hanya dicatat untuk peninjauan retensi, tanpa pemusnahan. Migrasi `packages/db/016_privacy.sql` dan rollback disiapkan, belum diterapkan ke klaster aktif maupun remote. Basis sementara interaktif masih di 015. Jangan memulai ulang atau menghapus data uji tanpa koordinasi. Skrip klaster baru mencakup 016.

Skenario T11 ditambahkan, belum dijalankan. Tunda pengujian aplikasi hingga tahap final; angka kelulusan M14.19 tidak mencakup perubahan ini. Periksa Clerk useReverification, masa berlaku, isolasi antar akun, memori ekspor besar, aksesibilitas, upgrade dan rollback. Selanjutnya F12 serta F14–18.

### M14.19 · 25 Desember 2026 · F10 pengingat akun

Migrasi `packages/db/015_reminders.sql` diterapkan hanya ke PostgreSQL sementara pengujian lokal tanpa memulai ulang klaster. API dan UI ruang kerja menjadwalkan, mengganti, membatalkan, menampilkan dan menandai notifikasi dibaca. `/notifikasi` tetap simulasi tab. Worker pemeliharaan memakai koneksi terbatas terpisah, REMINDERS_ENABLED mati secara bawaan. Tidak ada deploy atau migrasi remote. Klaster lokal `dev:clerk` tetap sementara; verifikasi terakhir identitas Clerk lokal masih nol. Jangan menyimpulkan login ujung ke ujung berhasil.

Bukti: Vitest 82/82, native PostgreSQL 11/11 dengan dua pekerja, restore dan rollback, Playwright Chromium akun 10/10 pada 320/768 dan skenario T10 juga lulus pada 1440. Build akun dan lint lulus (17 peringatan CSS lama). Belum menguji crash paksa, beban N06, MFA nyata atau persetujuan retensi. Berikutnya F11 reautentikasi dan privasi akun, lalu verifikasi pemindai serta alur mitra.

### M14.18 · F08, uji layanan dan login lokal

`GET /api/v1/me/dashboard` menggunakan satu snapshot RLS untuk jumlah, agenda WIB, arsip dan empat aktivitas tanpa catatan. Tampilan akun ada di `/ruang-kerja`, dengan tenggat opsional pada lamaran eksternal. `/beranda` tetap simulasi. `pnpm dev:clerk` menyediakan Clerk development dengan PostgreSQL TLS sementara di loopback, bukan Worker publik. Rute privat menunggu Clerk siap. Jangan me-restart klaster saat pengujian berlangsung.

Uji staging katalog nyata: `node tools/check-demo.mjs` 12 permintaan, 24 posisi unik, 8 sampel daftar median 96 ms dan maksimum 1.188 ms; bukan uji beban. Clerk development JWKS HTTP 200 dan formulir login dirender. Supabase demo 30/30 tabel mk ber-RLS; mk_runtime bisa membaca kolom histori yang diperlukan, bukan actor_id. Cloudflare Access masih tanpa aplikasi. Tidak ada deploy. Verifikasi akun nyata belum lengkap: agregat database sementara saat pengecekan awal belum menunjukkan identitas Clerk; cek ulang setelah membuka ruang kerja. Chromium dengan respons Clerk ditahan menunjukkan halaman menunggu sesi sebelum menyatakan keluar. PostgreSQL native 10/10, restore dan rollback lulus (12 pengguna fixture), 38 tes terarah dan 8 Playwright 320/768 lulus. Berikutnya validasi sesi A/B di API, lalu F10 pengingat akun.

### M14.17 · DevSecOps, F01–02, F05–09, F12 dan N04 · lokal

Lingkungan pengujian tetap lokal. `cf` menemukan satu Hyperdrive dengan cache mati, asal proyek demo dan login runtime terbatas. Tidak ada aplikasi Cloudflare Access saat pemeriksaan. `cf deploy --dry-run` di root tidak mengenali target monorepo; deteksi di apps/api menyarankan perubahan stack yang tidak diterapkan. Tidak mengaktifkan binding remote, tidak deploy. Jangan membuka Worker katalog untuk akun.

CI menggunakan pnpm 11.8.0, instalasi beku tanpa lifecycle, audit high/critical serta `tools/check_security.py`. API utama dan demo menolak mutasi lintas situs bertanda Fetch Metadata, memakai header proteksi dan binding API_LIMIT terpisah. Vite hanya loopback, pratinjau memakai header aset. Telemetri tanpa sampling eksplisit mati. Portal akun membersihkan pencarian, hasil dan dialog saat sesi berganti. Ruang kerja memuat halaman berikutnya, riwayat, catatan privat, arsip/pulihkan, unggah PDF sintetis dan versi melalui karantina bila layanan tersedia. Tidak ada pemindai nyata baru.

Bukti lokal: audit pnpm tanpa advisory, lint 17 peringatan CSS lama, Vitest 80/80, build akun dan demo, dry-run tiga Worker. Uji Chromium terarah 320/768/1440 sesuai skenario (lihat QA). PostgreSQL native 17.12 sementara dengan client 18.6 di luar repo: 9/9 tes TLS, dua JWT sintetis, konkurensi, restore dan rollback lulus. Dua pengguna baru membuat total 11; verifikasi ulang ID sebelum/sesudah rollback. Biner bukan instalasi sistem. Belum menjalankan seluruh matriks browser, GitHub Actions, sesi nyata Clerk, pemindai produksi atau beban N02. Lanjutan lokal: F08/F10 dashboard dan pengingat persisten, F11 reautentikasi dan permintaan privasi, F14–18 serta validasi akses lintas organisasi. Keputusan kampus tetap diperlukan untuk retensi dan modul akademik.

### Pemeriksaan Cloudflare CLI dan kesiapan pilot

Gunakan Cloudflare CLI `cf` untuk pemeriksaan layanan. `cf auth whoami --json` menunjukkan autentikasi valid (CLI 1.4.0). `cf workers scripts search --name magangkuy` menemukan hanya `magangkuy-staging` di akun aktif; `cf workers deployments list --worker magangkuy-staging` menunjukkan deployment aktif 24 Desember 2026 pukul 04:48 UTC dengan satu versi melayani 100% trafik. Ini bukan bukti bahwa perubahan lokal sudah tayang. Pemeriksaan hanya baca, tanpa perubahan konfigurasi atau deploy. Prioritas tetap lingkungan personal terisolasi dan uji dua akun sebelum data nyata; lihat [kriteria pilot](docs/PRODUCTION-READINESS.md).

### M14.16 · Supabase demo dan ruang kerja akun (F05–07)

Migrasi `packages/db/014_campus_publishing.sql` diterapkan ke Supabase **demo** sebagai `20261224132600_mk_014_campus_publishing` setelah uji migrasi data lama, rollback dan restore lokal. Riwayat migrasi dan 30/30 tabel `mk` ber-RLS diverifikasi. `anon`/`authenticated` tidak mendapat EXECUTE publikasi. `mk_runtime` dapat memanggil fungsi tetapi tidak dapat INSERT langsung ke pengumuman. `EXPLAIN` kueri bookmark berhasil. Rollback bersyarat ekspor ada di [database](docs/DATABASE.md). Tidak mengubah konfigurasi Clerk, Worker, atau data pengguna.

Dengan flag ruang kerja, detail lowongan persisten → Kelola simpanan akun → konfirmasi simpan/lepas. `/ruang-kerja` membaca profil, simpanan, lamaran nonarsip internal/eksternal dan dokumen. Catat eksternal menerima Persiapan atau Sudah dilamar dengan waktu WIB. Hanya tahap eksternal dapat diubah. Mutasi memeriksa pemilik dengan token yang sama. Tidak mengimpor simulasi tab. Ringkasan dibatasi 50 item per jenis; histori lengkap, paginasi dan penyelesaian konflik tahap masih perlu dilanjutkan.

Verifikasi: build berflag dan typecheck, 77 tes Vitest, lint tanpa galat (17 peringatan lama), Chromium profil dan tracker 320/768 serta tracker 1440 lulus. Respons browser sintetis. Belum ada uji PostgreSQL native (pg_config tidak tersedia), login nyata dua akun atau deploy. Langkah berikutnya: buktikan dua akun development pada Worker utama terisolasi dengan koneksi runtime terbatas, bukan Worker staging katalog.

### T01 · Token saat pergantian sesi

`apps/web/src/session-bridge.ts` membatalkan hasil permintaan token yang masih berjalan ketika sesi menjadi tidak aktif meskipun ID sama, berganti A → B → A, atau komponen dilepas. `pnpm exec vitest run tests/personal-client.test.ts` lulus 11 kasus. Build lokal dengan flag ruang kerja aktif lulus termasuk typecheck. Playwright profil pada Chromium 320/768 lulus 2/2 (keyboard, konflik, pergantian sesi dan aksesibilitas). Browser memakai sesi sintetis, bukan login Clerk. Tidak mengubah layanan remote.

### F01–02 / N04 · Isolasi profil dan pencabutan akses

Regresi T01–02 direproduksi: PATCH profil akun yang dinonaktifkan mendapat 412 karena RLS menyembunyikan baris. `apps/api/src/profile.ts` kini memeriksa visibilitas sebelum menyatakan konflik: 403 untuk akun nonaktif, 412 untuk versi usang akun aktif. Uji JWT lokal dua akun → API → PGlite dengan peran terbatas ada di `apps/api/src/session.test.ts` dan `packages/db/profile-fixture.ts`. `pnpm typecheck`, 25 uji terarah dan `pnpm test` (75/75) lulus; lint tanpa galat dengan 17 peringatan lama.

Pemeriksaan MCP tanpa mutasi: Supabase melaporkan 28 tabel `mk`, RLS aktif untuk users, identities, memberships dan organizations; nama migrasi terakhir `private_recruitment_workflow`. Jangan menyimpulkan kesetaraan dengan migrasi lokal 014 tanpa membandingkan skema. Proyek Sentry ditemukan, ingest belum diuji. Setelah autentikasi ulang, MCP Clerk mengonfirmasi satu instance development, klaim `mk_role` dari `user.public_metadata.magangkuy_role`, authenticator app dan backup code aktif, MFA tidak wajib global. Berikutnya verifikasi sesi nyata di development dan PostgreSQL terisolasi. Cloudflare tidak diperiksa.

### M3 / M14.10 · Workspace dan pemisahan target Worker

Pada `main` `9f4083f`, Biome menolak dua kunci `name` di `wrangler.jsonc`. Target utama kembali `magangkuy-foundation` (`index.ts`); untuk katalog `magangkuy-staging` gunakan **hanya** `wrangler.staging.jsonc` (`staging.ts`). Jika build Cloudflare mengharapkan nama staging, periksa pilihan berkas konfigurasi di pengaturan build, bukan mengganti nama Worker utama. Belum memeriksa pengaturan remote atau deploy.

`pnpm-workspace.yaml` mencakup `apps/*` dan `packages/*`. Tiga specifier lokal di lockfile mengikuti `*` dari manifest yang dipakai npm CI; tautan lokal dan versi tetap. Verifikasi Node 24 / pnpm 11: `pnpm install --offline --frozen-lockfile` dengan cache lokal mengenali enam proyek, `pnpm lint` tanpa galat (17 peringatan CSS), `pnpm test` 74/74, `pnpm build:demo` termasuk typecheck dan `pnpm worker:check` tiga dry-run lulus. Instalasi npm tidak selesai dalam batas waktu. Belum mengulang E2E, PostgreSQL native atau sesi Clerk nyata. Berikutnya: verifikasi T01–02 dengan dua akun sintetis pada lingkungan terisolasi sebelum membuka akses personal.

### Portal tiap peran, blueprint database dan penerbitan kampus · 24 Desember 2026

Basis main `a26c426`. F14/F18 diperluas: admin kampus dapat membuat pengumuman publik dan lowongan redirect titipan mitra, termasuk registrasi organisasi mitra tanpa akun. Kontrak, kebutuhan, database, QA dan desain diperbarui bersamaan. UI tersedia di `/publikasi` dan `/pengumuman`; API utama memakai penyimpanan PostgreSQL melalui migrasi `packages/db/014_campus_publishing.sql`. Worker demo khusus katalog tidak otomatis mendapat endpoint ini.

- Peran aplikasi `student`, `campus_admin`, `company` berasal dari klaim Clerk `mk_role`, dengan keanggotaan/assignment database tetap menentukan cakupan. Bukan custom Organization Roles; konektor tidak mendukung pembuatan katalog role tersebut. Panduan operator dan pemetaan ada di [peran Clerk](docs/CLERK-ROLES.md).
- Perubahan remote yang benar-benar dilakukan hanya pada Clerk **development**: klaim `mk_role` dari `user.public_metadata.magangkuy_role`, serta opsi authenticator app dan backup codes. Konfigurasi dibaca, dipreview dry-run, diterapkan, lalu dibaca ulang. Tidak menetapkan metadata peran pada akun pengguna mana pun.
- Publikasi memerlukan admin aktif pada kampus terkait, klaim admin, MFA faktor kedua kurang dari 10 menit, alasan, audit atomik dan idempotensi. Mitra tanpa akun menggunakan pendaftaran eksternal HTTPS; tidak menerima CV lewat Magangkuy. UI membuang formulir saat sesi berubah dan mempertahankan isian pada kegagalan jaringan.
- `/portal` kini punya kartu/navigasi khusus siswa, admin kampus dan perusahaan berdasarkan `/me/access`; membership diambil dari database, akses objek tetap dicek API. Diagram ERD, matriks, sequence dan rekomendasi ada di `docs/PORTAL-BLUEPRINT.md`. Panduan clone dan batas perpindahan akun/data ada di `docs/DEVELOPMENT-TRANSFER.md`.
- Koreksi readiness katalog 12 → 18 dari pekerjaan sebelumnya tetap disertakan.

**Verifikasi aktual:** test restore dengan migrasi 014 lulus satu kasus. Tes terarah akhir lima file lulus 39 kasus. Typecheck dan build Vite lulus. Empat belas tes Playwright portal/publikasi pada 320/1440 lulus; mencakup tiga role, membership hilang, retry, pergantian sesi, keyboard dan overflow. Build browser perlu dibuat ulang sebelum Playwright. `python3 tools/check_docs.py` lulus 19 dokumen. Biome pada file implementasi lulus setelah impor disusun.

**Batas / lanjutan:** belum ada instance Clerk production, penetapan akun admin/institusi, migrasi remote atau deploy. Belum membuktikan sesi/MFA Clerk nyata maupun koneksi tulis Worker–PostgreSQL; native PostgreSQL masih perlu runner yang mendukung. Portal simulasi lama dan data tracker per tab belum dimigrasi ke akun. Publikasi baru tambah-saja; koreksi/penarikan UI perlu tindak lanjut sebelum operasional mandiri. Kegagalan e2e baseline lama belum ditangani dalam irisan ini. `npm run check` tidak dijalankan. Rollback database dijelaskan di DATABASE; rollback konfigurasi Clerk menghapus klaim tambahan dan mengembalikan opsi MFA ke konfigurasi sebelumnya setelah memeriksa dampak pengguna.

### Penyegaran UI/UX, palet biru laut–teal, Kanban, cadangan dan pratinjau dokumen · 24 Desember 2026

Pembaruan frontend lokal untuk alur simulasi per tab (`sessionStorage` tetap tidak berubah; tidak ada aktivasi produksi, layanan berbayar atau perubahan backend/DB):

- **Palet warna seragam (`docs/tokens.css`):** disesuaikan ke palet biru laut–teal (`--mk-brand: #105d77`, `--mk-hover: #003f64`, `--mk-pressed: #023263`, `--mk-teal: #019a9f`, `--mk-cyan: #16c6c6`, `--mk-accent: #d8ffff`, `--mk-tint: #ebf9fa`, `--mk-canvas: #f3f9fa`, `--mk-ink: #0a223c`, `--mk-muted: #456074`) pada stylesheet web, SVG (`mark.svg`, `journey.svg`), meta theme color, dan pratinjau PDF. Warna hijau lama di `tracker.css`, `documents.css` dan `reminders.css` sudah dibersihkan.
- **Beranda, Jelajah & Login (`/beranda`, `/jelajah`, `/masuk`):** katalog contoh diperluas dari 12 menjadi 18 lowongan sintetis Indonesia, ditambah ilustrasi lokal (`hero-campus.jpg`, `auth-study.jpg`) dan layout `/masuk` dua kolom dengan validasi klien (`apps/web/src/login-validation.test.ts`). Chip filter cepat `mode` dan `field` kini terbentuk dinamis dari data katalog (`apps/web/src/job-media.ts`), ditambah chip cepat **Berbayar** (`payType=paid`) dan **≤ 7 hari** (`deadline=soon`).
- **Sampul default & kustom (`/lamaran/baru`, `apps/web/src/job-cover.tsx`):** kartu dan formulir eksternal mendukung sampul SVG default berdasarkan domain/institusi atau foto kustom (`https://` tervalidasi atau unggahan PNG/JPG/WEBP ≤ 400 KB yang disimpan di `sessionStorage` tab).
- **Lamaran: Papan tahap Kanban & Cadangan (`/lamaran`, `apps/web/src/tracker.tsx`, `apps/web/src/backup.ts`):** toolbar bersama dengan pengalih `Aktif / Arsip` dan `Daftar / Papan tahap` (6 kolom: Persiapan, Dilamar, Seleksi & Tes, Wawancara, Penawaran, Selesai; tombol aksi cepat maju tahap dengan `Wawancara → Penawaran`). Tombol **Cadangan** selalu aktif untuk ekspor CSV/JSON dan impor ulang `.json` tervalidasi (skema v1, maks. 2 MB, maks. 200 entri, sanitasi tautan/sampul) dengan pilihan **Gabungkan** atau **Ganti semua**.
- **Dokumen & Notifikasi (`/dokumen`, `/notifikasi`, `apps/web/src/documents.tsx`, `apps/web/src/sample-pdf.ts`):** modal **Pratinjau PDF** menampilkan badge versi (`v{n}`, `Terbaru`, `{n} lamaran`, status `Siap`/`Diblokir`) dengan dua mode (**Ringkasan dokumen** bergaya lembar A4 biru laut dan **Tampilan PDF asli** via `iframe` Blob URL yang dibersihkan saat ditutup). Halaman Notifikasi diselaraskan ke token palet terbaru.

**File utama:** `docs/tokens.css`, `apps/web/index.html`, `apps/web/public/mark.svg`, `apps/web/public/journey.svg`, `apps/web/src/main.tsx`, `apps/web/src/tracker.tsx`, `apps/web/src/tracker.css`, `apps/web/src/backup.ts`, `apps/web/src/backup.test.ts`, `apps/web/src/documents.tsx`, `apps/web/src/documents.css`, `apps/web/src/sample-pdf.ts`, `apps/web/src/reminders.css`, `apps/web/src/job-media.ts`, `apps/web/src/job-cover.tsx`, `apps/web/src/external.tsx`, `apps/web/src/auth.tsx`, `apps/web/src/import-panel.css`, `tests/core.test.ts`.

**Verifikasi aktual:**
- `npx tsx --test apps/web/src/backup.test.ts apps/web/src/job-media.test.ts apps/web/src/login-validation.test.ts` lulus (17/17).
- `npx vitest run tests/core.test.ts` lulus (20/20; uji paginasi disesuaikan untuk loop `nextCursor` pada 18 item katalog).
- `compile_applet` (build produksi) dan `lint_applet` (Biome) lulus dengan 0 error (17 peringatan `noDescendingSpecificity` lama pada CSS yang tidak memengaruhi build).
- Pemeriksaan browser `playwright-cli` pada `1440×900`, `390×844` dan `320×740`: filter cepat `Berbayar` (18 → 16 lowongan), Kanban 6 kolom (tombol `Wawancara` → `Ke Penawaran`), modal Cadangan, Pratinjau PDF CV v1, halaman Notifikasi, 0 error konsol, dan 0 luapan horizontal (`scrollWidth === innerWidth`) setelah penataan ulang toolbar mobile.
- `python3 tools/check_docs.py` lulus (16 berkas Markdown, tautan lokal, ID kebutuhan, dan pasangan kontras lolos setelah `--mk-success` digelapkan sedikit menjadi `#058082` agar rasio terhadap putih mencapai 4,76:1; `--mk-teal-deep` tetap `#06888a`).

**Belum diuji / batas:** sesi Clerk produksi nyata, integrasi API personal/dokumen/scanner di Worker staging, suite PostgreSQL native, dan deploy ke staging/produksi. Rollback UI aman tanpa migrasi database karena seluruh data tetap di `sessionStorage` per tab.

### Penyempurnaan katalog dan keyboard

24 Desember, basis `b9c1f49` di main. F03/F08, N03/N08: hierarki judul katalog diperjelas; pencarian, kartu dan beranda memakai batas warna token ITTS. Tombol lewati navigasi memindahkan fokus ke konten utama lalu pencarian. Uji keyboard baru berjalan pada 320/390/768/1440 px dan menghasilkan `docs/screens/catalog-upgrade-*.png`. `npm run check` lulus 69 tes unit/integrasi dan 179 tes browser; enam tes profil aktif dilewati pada build default. Bukti ini tidak mencakup Clerk nyata. Perubahan berada di branch fitur, belum dideploy.

Produksi masih terblokir domain/instance Clerk production, lingkungan database terpisah dari demo, konfigurasi koneksi privat, scanner dan pemulihan lintas layanan. Domain, pemilik operasi, batas anggaran dan retensi perlu keputusan pemilik; jangan menganggap status UI sebagai persetujuan pengolahan data nyata. Rollback UI tidak memerlukan migrasi.

Baseline kerja `935fb6d` dari `origin/main`; perubahan ada pada branch `feat/itts-ui-and-readiness`. **Build staging versi `a9463d8f-7e93-44c1-8cce-836800459c51` sudah live** pada 24 Desember; deployment `ce4f3cea-19ac-47f7-ad95-1a35b4ebb5e4`.

- `/panduan` menyediakan tahapan mahasiswa, FAQ keyboard dan penjelasan ruang contoh/akun. Palet biru–navy dengan aksen toska, pita nama Institut Teknologi Tangerang Selatan dan ilustrasi diselaraskan; lihat [desain](DESIGN.md).
- Clerk React sekarang memakai aplikasi Magangkuy instance development. Rute `/masuk` memuat komponen SignIn Clerk berbahasa Indonesia, provider bertema ITTS, dan penghubung sesi yang membatalkan data saat sesi berubah. Path Clerk diarahkan ke `/masuk` dan `/beranda`. Staging telah dibangun dengan publishable key development yang cocok; tidak ada secret Clerk pada klien. Ini hanya login development, bukan penerimaan data nyata.
- Profil akun di `/ruang-kerja` dapat disunting di balik flag: validasi DTO, token per operasi, pemeriksaan pemilik, batas waktu, konflik versi dengan isian dipertahankan, dan penutupan data saat sesi berubah. Provider sesi nyata belum terpasang; wajib memancarkan `magangkuy:session-changed` sebelum perubahan akun/logout.
- [Panduan database](docs/DATABASE-GUIDE.md), [audit kesiapan](docs/PRODUCTION-READINESS.md) dan `tools/audit-database.sql` menjelaskan struktur, akses dan batas bukti dengan bahasa operasional.
- Audit Supabase: 28 tabel `mk` ber-RLS, anon/authenticated tanpa USAGE, role aplikasi tanpa superuser/BYPASSRLS; bucket privat PDF 5 MiB masih kosong. Tidak ada migrasi atau perubahan database; koneksi personal dan scanner tetap tertutup.
- Worker staging tetap katalog demo. Cloudflare observability kini aktif: sampling 10%, query string disamarkan, log sampling 10% tanpa persistensi, invocation logs, traces dan issues mati; Logpush tetap mati. `AUTH_ENABLED`, `PERSONAL_ENABLED`, dan `DOCUMENTS_ENABLED` masih false.
- Sentry DSN lama tersedia, tetapi event `ui_exception` yang ada tetap tanpa stack dan IP pernah tercatat. Konektor tidak menyediakan pengaturan privasi proyek; sign-in dashboard Sentry dialihkan ke autentikasi. Jangan anggap konfigurasi IP sudah diperbaiki atau Sentry backend sudah menerima event baru.
- Upload awal aset memakai MIME keliru sehingga browser menampilkan HTML sebagai teks. Sudah diperbaiki dengan upload ulang metadata MIME dan redeploy versi `a9463d8f-7e93-44c1-8cce-836800459c51`. Browser kini merender form Clerk Bahasa Indonesia pada `/masuk`, konsol bersih; `/api/v1/health` dan katalog mengembalikan 200. Jalur Wrangler lokal tetap belum terautentikasi; rilis staging dilakukan lewat API Cloudflare. Tiga dry-run Worker sukses.

**Bukti lokal:** `npm run check` lulus pemeriksaan dokumen, dua tes biaya, lint, 69 tes unit/integrasi, typecheck, build dan 179 tes browser (enam tes profil aktif sengaja dilewati pada build default). Build dengan flag personal aktif lalu enam tes profil terpisah lulus pada Chromium 320/390/768/1440, Firefox dan WebKit, termasuk pemeriksaan axe. `npm run worker:check` lulus tiga dry-run; ini bukti packaging, bukan koneksi layanan. Bukti visual panduan/profil tersedia di `docs/screens/`. Normalisasi LF melalui `.gitattributes` menjaga hasil formatter lintas Windows/Linux.

**Pembaruan UI `/masuk` · 24 Desember:** UI diperbarui menjadi layout dua kolom desktop dan satu kolom mobile, dengan identitas Magangkuy/ITTS, ilustrasi lokal, jalur bantuan, teks Clerk berbahasa Indonesia yang eksplisit, dan peringatan akun uji. Tidak mengubah alur autentikasi atau mengaktifkan data personal. `ui-ux-pro-max` dipasang di `.opencode/skills/`; plugin Ponytail dipasang pada konfigurasi OpenCode pengguna. Sumber skill dikecualikan dari Biome karena berkas pihak ketiga tidak mengikuti formatter proyek. Setelah perubahan ini, lint, typecheck, build, dan pemeriksaan dokumen lulus. Login belum diverifikasi visual di browser lokal karena environment build tidak memuat publishable key Clerk development; tidak ada deployment baru.

**Batas verifikasi:** suite PostgreSQL native terblokir WSL2 (`HCS_E_HYPERV_NOT_INSTALLED`); CI PR menemukan pemanggilan `pnpm` lama dalam skrip tes PostgreSQL, kini diganti ke npm dan menunggu rerun. Respons profil browser sintetis. Sesi Clerk, koneksi personal Worker, scanner PDF, pemulihan lintas layanan dan perjalanan personal utuh belum dibuktikan. Aplikasi belum siap menerima data mahasiswa nyata.

**Lanjutan:** pengguna dapat meninjau `/masuk` staging dengan akun Clerk development. Jangan pakai akun/data mahasiswa sungguhan. Selanjutnya pasang konfigurasi verifikasi Clerk di backend dan endpoint JWKS/issuer/APP_ORIGIN melalui secret manager setelah uji token nyata. Buktikan isolasi dua akun serta persistensi sebelum membuka flag personal. Lengkapi bookmark/pengingat akun, unggah/pengajuan dan pemulihan. Minta login dashboard Sentry untuk meninjau IP/retensi. Keputusan kampus tentang domain, anggaran, retensi, consent, scanner dan operator tetap dibutuhkan. Rollback UI tanpa migrasi dengan Worker deploy sebelumnya dan membuang variabel build Clerk.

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
