# Magangkuy Relay — mulai di sini

Checkpoint 29 Desember 2026. **PR #24 MERGED** ke `main` pada `0c51665ef17735654d2dbf40da05c51b26326564`; verifikasi GitHub 29 Des 08:22 UTC. Feature head sebelum merge `2a0767e040f35d9ed5f728be120bf985a859a8a5`. Checks saat merge: `check` dan Workers Builds sukses; Prelint/Decision Review netral. Demo Relay tetap di staging; versi aktif belum dibaca ulang. Perubahan M18.2 telah masuk main, tetapi deploy M18.2 **belum terverifikasi**. Tes lokal 29 Des: `npm test` 88 lulus/1 dilewati; `npm run build` lulus; Relay Playwright 4/4 lulus pada 320 px; akun sintetis 10/10 pada 320/768 px dengan flag build; lint exit 0, 26 warning/7 info. `node tools/check-demo.mjs` langsung memeriksa staging anonim (12 requests, 8 sampel, median 230 ms, maks 1,558 ms), bukan browser user journey/live inference. Jangan sebut paket kompetisi final: belum ada live inference, active Worker revision, atau Devpost submission. Tenggat 11 Jan 2027 16:00 UTC / 23:00 WIB. [Status per lingkungan](PRODUCTION-READINESS.md) · [Demo Indonesia](https://magangkuy-staging.mlar.workers.dev/relay) · [Demo juri](https://magangkuy-staging.mlar.workers.dev/relay?lang=en) · [Aturan](https://cognizant-agenticweb.devpost.com/rules). Lanjutan: verifikasi versi staging lewat akses sah, uji anonim/sintetis; live inference dan submission tetap terpisah serta submission perlu otorisasi event khusus.


## Bandingkan dua posisi

V4.4 — uji lokal setelah `npm run build` dengan `npm run test:relay`. Buka `/relay?weeks=16`, sematkan **Product Designer** dengan Enter, lalu cari `remote SQL`. Kolom pertama tetap menampilkan posisi sematan walau tidak cocok dengan pencarian. Kolom kedua mengikuti posisi aktif **Data Engineer**. Bandingkan durasi, selisih, kompensasi bulanan, lokasi dan tenggat. Tenggat kosong bukan berarti pendaftaran selalu terbuka.

Naikkan target ke 20 minggu: masing-masing kurang 8 dan 4 minggu. Saat hasil kosong, tabel dan bukti agen menghilang. Ulangi pencarian untuk mengembalikan tabel. Tautan hanya membuka posisi aktif, target dan bahasa. Sematan tidak mengubah `read_comparison` dan hilang saat muat ulang. Tekan **Lepas sematan** untuk memilih pembanding baru tanpa memuat ulang.

## Jaringan agen

V4 · F03/F04: `magangkuy_planner` membedakan nama jaringan dari rute `/relay` agar pemeriksa tidak membuka katalog `/`. Integrasi yang menyebut nama jaringan lama harus memperbarui referensinya. `relay_guide` dapat meminta `evidence_review` memeriksa informasi yang hilang atau bertentangan tanpa alat tambahan. Panel aktivitas menampilkan status panggilan terakhir, bukan bukti akurasi. Tiga jaringan pendamping tetap satu penerbit. Uji `tests/peers.e2e.ts` memakai respons skrip lokal, tanpa biaya. Uji resmi lokal `node conformance/check_site.mjs http://127.0.0.1:3000/relay --local-site --scripted-only --chrome <chromium>` lulus dari checkout penyelenggara. P2 belum diuji: hanya jalankan satu permintaan sintetis dengan kuota yang disetujui, tanpa pengulangan otomatis.

## Demo tanpa akun: cari magang 16 minggu

[English walkthrough and screenshots](RELAY-DEMO.md) · [Hasil CI V4.3](https://github.com/PaKu211/frontend-magangkuy/actions/runs/52161081642). Versi staging `4f9a64f` lulus 52 tes browser lokal. Di staging, uji 390 dan 1440 px mencakup filter, fokus keyboard, persiapan dan tautan.

1. Buka [Relay dengan target 16 minggu](https://magangkuy-staging.mlar.workers.dev/relay?weeks=16). Product Designer menawarkan 12 minggu, kurang 4 minggu. Centang salah satu persiapan.
2. Pada V4.3, aktifkan **Hanya durasi yang memenuhi target**. Dari 15 posisi berbayar yang masih terbuka pada tanggal simulasi, 10 memenuhi target. Durasi yang belum diketahui tidak dihitung sebagai cocok. Daftar dan `read_comparison` menggunakan hasil yang sama.
3. Ketik `Product Designer`. Saat hasil kosong, agen tidak mendapatkan posisi lama. Tekan **Atur ulang filter**. Fokus kembali ke pencarian, target tetap 16 minggu dan persiapan Product Designer tetap tercentang.
4. Pilih **Bagikan perbandingan**. Buka tautannya di tab baru. Target dan posisi ikut terbuka, tetapi pilihan persiapan tidak ikut disalin. Penyaringan hanya berlaku di halaman asal.

## Lanjutkan dari checkout baru

~~~sh
git clone --branch feat/open-agentic-web https://github.com/PaKu211/frontend-magangkuy.git
cd frontend-magangkuy
git status -sb
git log -1 --oneline
git diff --stat 0b326803d5f3826835985714fd1d196e935f6c38 HEAD
~~~

Baca `AGENTS.md` dan `HANDOFF.md`. Jika sudah punya checkout, cek perubahan lokal sebelum pindah branch. Jangan menimpa pekerjaan orang lain. Baseline akademik `0b32680`; staging V4.4 `9858fd9` lulus uji tabel di browser publik dan Stage 1 `--scripted-only` pada `/relay?lang=en`. Lihat [versi dan rollback](PRODUCTION-READINESS.md). Untuk V4.3 `4f9a64f`, [GitHub Actions](https://github.com/PaKu211/frontend-magangkuy/actions/runs/52161081642) dan Cloudflare lulus untuk versi itu. Commit dokumentasi berikutnya tidak otomatis mengganti versi staging. Cek SHA, status PR dan rilis aktif sebelum membuat perubahan.

Node 24, pnpm 11.8.0 dan Python 3. Dari root, tanpa kredensial:

~~~sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec playwright install chromium
python3 tools/check_docs.py
python3 tools/check_security.py
pnpm build
pnpm test:relay
pnpm dev
~~~

Buka `http://127.0.0.1:3000/relay?lang=en`. `pnpm build` menyiapkan origin preview `127.0.0.1:4173` untuk Playwright. `pnpm build:demo` mengganti hasil di `apps/web/dist` dengan origin staging; ulangi `pnpm build` sebelum tes lokal. Untuk seluruh suite, pasang browser Firefox dan WebKit beserta dependensi sistem di runner yang sesuai lalu jalankan `pnpm check`. Jangan menjalankan tes mutasi terhadap layanan publik.

## Peta implementasi dan bukti

- F03/F04: `apps/web/src/relay.tsx` dan `relay.css` menangani bahasa, filter dan selisih durasi. `home.tsx` serta `main.tsx` menyediakan pintu masuk. Di staging `apps/api/src/staging.ts` melayani `GET /api/v1/relay/listings` (18 contoh, tanggal tetap 21 Desember 2026). `GET /api/v1/listings` tetap memakai katalog mitra Supabase. Jangan mengganti respons layanan yang gagal dengan data contoh. Lihat [API](API.md).
- F07: `apps/web/src/tab-store.ts` mencatat Persiapan hanya setelah konfirmasi. Tidak ada pengiriman ke perusahaan. Catatan tab tidak dipindahkan ke akun.
- `apps/web/public/relay-actions.js`: `read_comparison` hanya membaca ringkasan publik `#relay-evidence`. `tools/relay-generate.mjs` menghasilkan [manifest](https://magangkuy-staging.mlar.workers.dev/agent-manifest.json), [graf](https://magangkuy-staging.mlar.workers.dev/relay.network.json), [tautan](https://magangkuy-staging.mlar.workers.dev/links.json) dan `relay-peers/`. Dua target pribadi (12/16 minggu) dan satu agen penyusun pertanyaan memakai **penerbit yang sama**, bukan kebijakan resmi kampus atau bukti integrasi perusahaan. Jangan menambahkan jembatan aksi kosong. [Panduan teknis](../tools/relay-README.md).
- Uji cepat tanpa login: pilih Product Designer. Target 12 minggu terpenuhi; ubah ke 16, hasil `Short by 4 weeks`. Pembimbing tetap belum terkonfirmasi. Pencarian kosong tanpa hasil harus membuat aksi tidak tersedia. Pada data uji pilih Backend Developer, batalkan pencatatan, lalu konfirmasi dan buka kembali. Alur ini diuji di staging. `tests/peers.e2e.ts` menggunakan runtime browser dan graf asli dengan respons model skrip lokal, bukan inferensi nyata.

## Uji tautan dan autentikasi

Buka `/relay?job=a0000000-0000-4000-8000-000000000002&weeks=16&lang=en`. Product Designer berdurasi 12 minggu menampilkan `Short by 4 weeks`. Gunakan Share comparison untuk menyalin tautan. Hanya posisi contoh, target dan bahasa yang dibawa. Pilih 12, 16, 20 atau 24 minggu; nilai lain kembali ke 12. Uji juga izin clipboard ditolak dan navigasi keyboard.

Akses baca administratif Clerk untuk Magangkuy development sudah diverifikasi. Domain instance cocok dengan widget `/masuk` pada staging di 390 dan 1440 px. Login pengguna penuh belum diuji. Untuk pengujian berikutnya gunakan akun sintetis yang disetujui dan interaksi pemilik. Jangan ubah role, MFA atau konfigurasi produksi. Lihat [peran dan MFA](CLERK-ROLES.md).

## Kriteria selesai dan batas rilis

- Gunakan [repo Cognizant](https://github.com/cognizant-ai-labs/agentic-web) terpisah. Referensi runtime Apache 2.0 `a5efcf59148eebb7f37a97874532f9f6d03637df`; kandidat versi saat pembukaan `e4a8727`. Pertahankan lisensi dan file vendor. Dari root repo Cognizant, sebagai pengguna non-root dengan Chrome bersandbox, jalankan `node conformance/check_site.mjs 'https://magangkuy-staging.mlar.workers.dev/relay?lang=en' --scripted-only --chrome /path/to/chrome` dengan path Chrome yang benar. Berkas dan halaman `/relay` serta `/relay?lang=en` pada `4f9a64f` lulus pemeriksaan resmi dengan `--scripted-only`. Jangan menonaktifkan sandbox. Simpan hasil terpisah untuk berkas, halaman dan panggilan model nyata.
- Uji inferensi dengan penyedia yang disetujui, tanpa biaya tak disetujui. Minta perbandingan dua target dan draf pertanyaan pembimbing. Pastikan tidak ada klaim persetujuan akademik. Jangan gunakan data pribadi. Verifikasi hak penggunaan kode dan aset, lisensi dan uraian kontribusi baru terhadap baseline. Materi Inggris, screenshot dan video browser YouTube publik kurang dari dua menit dengan penjelasan peserta sendiri. Jangan tampilkan rahasia atau menyajikan tes skrip sebagai model nyata.
- Staging menggunakan `wrangler.staging.jsonc` dan `pnpm build:demo`. Pertahankan konfigurasi Clerk development, pembatas laju, Sentry dan Supabase. Preview PR tidak sama dengan rilis staging. Tidak ada migrasi. Bila rilis disetujui, simpan versi aktif sebelum perubahan dan pulihkan versi itu bila regresi. Verifikasi JSON dan CORS, halaman Relay, katalog mitra, `/api/v1/health` dan login. Jangan menyentuh Worker akun. Dokumen ini bukan izin untuk merge, deploy, mengubah akun atau submit.
