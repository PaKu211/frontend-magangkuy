# Magangkuy

Branch produk **magangkuy** · M3 Engineering Foundation. Pertahankan branch ini sebagai jalur pengembangan tersendiri. Target PR produk adalah magangkuy. Jangan gabungkan seluruh branch ini ke main karena main memuat tugas kuliah dan struktur kedua branch berbeda.

[Indeks spesifikasi](MAGANGKUY.md) · [Panduan agen](AGENTS.md) · [Progres](HANDOFF.md) · [Tahapan](docs/ROADMAP.md)

## Menjalankan lokal

Gunakan Node sesuai .node-version, pnpm 11.25.0 dan Python 3. Dari root branch produk, jalankan perintah berikut tanpa kredensial.

~~~sh
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
~~~

Buka http://127.0.0.1:5173 lalu cari Bandung, simpan Product Designer, buka Tersimpan dan lepaskan bookmark. Data sintetis hanya dalam memori tab. Muat ulang untuk mereset. GET /api/v1/health harus menghasilkan hanya status ok. Bridge Vite untuk pemeriksaan publik ini tidak meneruskan body atau header. Ganti atau perluas bridge sebelum menguji API berautentikasi.

## Pemeriksaan

~~~sh
pnpm exec playwright install chromium
pnpm check
pnpm worker:check
~~~

Gunakan CHROMIUM_PATH bila memakai biner Chromium lokal. Pada Linux baru tambahkan --with-deps saat memasang Chromium jika diperlukan. Perintah check menjalankan validasi dokumen, lint, Vitest, TypeScript, build Vite dan Playwright. Test browser memakai dist dari build. Bukti layar sintetis tersedia dalam test-results. Workflow GitHub hanya untuk push dan PR ke magangkuy. Tidak ada deploy otomatis.

## Batas teknologi M3

- apps/web adalah React dan Vite. Tampilan memakai token lokal dan ilustrasi SVG. Dua tab tersedia, navigasi lengkap mengikuti milestone produk.
- apps/api memuat entrypoint Hono. Wrangler membundel TypeScript sumber dan aset web setelah build. worker:check hanya dry-run. workers.dev dan URL preview dinonaktifkan. Belum ada route publik, domain, database atau binding cloud.
- packages/contracts memuat kontrak Zod. packages/ui mengimpor token kanonis dari docs. packages/db berisi migrasi SQL pertama dan tes PostgreSQL tertanam melalui PGlite. Tes membuat role mk_runtime terbatas pada database sementara. Migrasi perlu role tersebut sebelum dijalankan dan tidak boleh diterapkan langsung ke produksi.
- M4 perlu pemetaan identitas tepercaya, koneksi PostgreSQL sesungguhnya, uji pool dan kebijakan tulis sebelum akses akun. Tidak ada bypass autentikasi demo.
