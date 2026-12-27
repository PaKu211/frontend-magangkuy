# Magangkuy Relay — mulai di sini

Catatan 27 Desember 2026, 05.45 UTC. **Sudah di staging, belum submit Devpost.** Lanjutkan [PR #24](https://github.com/PaKu211/frontend-magangkuy/pull/24) pada `feat/open-agentic-web`, bukan `main`. [Demo Indonesia](https://magangkuy-staging.mlar.workers.dev/relay) · [Demo juri](https://magangkuy-staging.mlar.workers.dev/relay?lang=en) · [Aturan](https://cognizant-agenticweb.devpost.com/rules). Tenggat 11 Januari 2027, 16.00 UTC / 23.00 WIB. Periksa ulang bila jadwal berubah.

V4 · F03/F04: `magangkuy_planner` membedakan nama jaringan dari rute `/relay` agar pemeriksa tidak membuka katalog `/`. Integrasi yang menyebut nama jaringan lama harus memperbarui referensinya. `relay_guide` dapat meminta `evidence_review` memeriksa informasi yang hilang atau bertentangan tanpa alat tambahan. Panel aktivitas menampilkan status panggilan terakhir, bukan bukti akurasi. Tiga jaringan pendamping tetap satu penerbit. Uji `tests/peers.e2e.ts` memakai respons skrip lokal, tanpa biaya. Uji resmi lokal `node conformance/check_site.mjs http://127.0.0.1:3000/relay --local-site --scripted-only --chrome <chromium>` lulus dari checkout penyelenggara. P2 belum diuji: hanya jalankan satu permintaan sintetis dengan kuota yang disetujui, tanpa pengulangan otomatis.

## Lanjutkan dari checkout baru

~~~sh
git clone --branch feat/open-agentic-web https://github.com/PaKu211/frontend-magangkuy.git
cd frontend-magangkuy
git status -sb
git log -1 --oneline
git diff --stat 0b326803d5f3826835985714fd1d196e935f6c38 HEAD
~~~

Baca `AGENTS.md` dan `HANDOFF.md`. Jika sudah punya checkout, cek perubahan lokal sebelum pindah branch. Jangan menimpa pekerjaan orang lain. Baseline akademik `0b32680`; versi aplikasi staging yang diuji `b2ad8fd`. [GitHub Actions](https://github.com/PaKu211/frontend-magangkuy/actions/runs/52061360095) dan Cloudflare lulus untuk versi itu. Commit dokumentasi berikutnya tidak otomatis mengganti versi staging. Cek SHA, status PR dan rilis aktif sebelum membuat perubahan.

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

## Pekerjaan pertama: Clerk MCP, bukan login aplikasi

**Gejala:** registrasi klien MCP ditolak dengan `400 invalid_redirect_uri` untuk klien native. Callback yang ditolak memakai HTTP di host publik. HTTP loopback pada mesin lokal berbeda dari HTTP di host publik. Respons 404 saat membuka callback sendiri tidak menguji alur OAuth. Jangan mengubah redirect login mahasiswa, DNS Magangkuy, role, MFA, atau allowlist aplikasi untuk memperbaiki konektor ini.

1. Periksa `hermes mcp list` pada profil agen yang benar. Jika memakai backend jarak jauh, utamakan Hermes Desktop dan backend terkini yang mendukung penerusan callback lokal. Alternatif: jalankan CLI dan browser di mesin yang sama. Instalasi lokal lain tidak otomatis memberi akses pada agen jarak jauh.
2. Hanya dengan izin pemilik, tambahkan server resmi bila belum ada: `hermes mcp add clerk --url https://mcp.clerk.com/mcp --auth oauth`. Jika sudah terdaftar tetapi belum login, gunakan `hermes mcp login clerk --flow browser`. Pemilik memilih workspace yang tepat dan meninjau izin sendiri. Jangan menempel URL callback, kode, token atau kunci ke chat, log atau repo. Bila masih ditolak, hentikan dan laporkan jenis klien serta skema URI tanpa parameter ke pengelola Hermes. Jangan menebak URL HTTPS atau mengulang pendaftaran tanpa perubahan.
3. Jalankan `hermes mcp test clerk`, muat ulang MCP bila perlu, lalu pastikan aplikasi dan instance **development** yang benar terlihat dengan pemeriksaan baca saja. Jangan mengubah konfigurasi produksi. [Dokumentasi Hermes](https://hermesagent.com/docs/user-guide/features/mcp) · [Clerk MCP](https://clerk.com/docs/guides/ai/mcp/clerk-mcp-server) · [OAuth native §7.3](https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3).
4. Pada pemeriksaan terakhir, widget Clerk development tampil di staging `/masuk` dan portal akun `/masuk` serta `/daftar`. Ini bukan bukti sesi login berhasil atau akses admin MCP. Login penuh menunggu akun uji yang disetujui dan interaksi pemilik. Periksa [peran dan MFA](CLERK-ROLES.md). Akses manajemen Supabase sebelumnya mengembalikan 403; katalog publik tetap berfungsi. Jangan meminta token luas untuk menjalankan demo.

## Kriteria selesai dan batas rilis

- Gunakan [repo Cognizant](https://github.com/cognizant-ai-labs/agentic-web) terpisah. Referensi runtime Apache 2.0 `a5efcf59148eebb7f37a97874532f9f6d03637df`; kandidat versi saat pembukaan `e4a8727`. Pertahankan lisensi dan file vendor. Dari root repo Cognizant, sebagai pengguna non-root dengan Chrome bersandbox, jalankan `node conformance/check_site.mjs 'https://magangkuy-staging.mlar.workers.dev/relay?lang=en' --scripted-only --chrome /path/to/chrome` dengan path Chrome yang benar. Berkas publik memenuhi pemeriksaan, tetapi pemeriksaan halaman resmi sebelumnya terhambat sandbox. Jangan menonaktifkan sandbox. Simpan hasil terpisah untuk berkas, halaman dan panggilan model nyata.
- Uji inferensi dengan penyedia yang disetujui, tanpa biaya tak disetujui. Minta perbandingan dua target dan draf pertanyaan pembimbing. Pastikan tidak ada klaim persetujuan akademik. Jangan gunakan data pribadi. Verifikasi hak penggunaan kode dan aset, lisensi dan uraian kontribusi baru terhadap baseline. Materi Inggris, screenshot dan video browser YouTube publik kurang dari dua menit dengan penjelasan peserta sendiri. Jangan tampilkan rahasia atau menyajikan tes skrip sebagai model nyata.
- Staging menggunakan `wrangler.staging.jsonc` dan `pnpm build:demo`. Pertahankan konfigurasi Clerk development, pembatas laju, Sentry dan Supabase. Preview PR tidak sama dengan rilis staging. Tidak ada migrasi. Bila rilis disetujui, simpan versi aktif sebelum perubahan dan pulihkan versi itu bila regresi. Verifikasi JSON dan CORS, halaman Relay, katalog mitra, `/api/v1/health` dan login. Jangan menyentuh Worker akun. Dokumen ini bukan izin untuk merge, deploy, mengubah akun atau submit.
