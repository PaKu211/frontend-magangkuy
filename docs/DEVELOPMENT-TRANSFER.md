# Melanjutkan pengembangan di komputer lain

## Apa yang ikut Git

Kode, migrasi/rollback SQL, tes sintetis, dokumentasi, konfigurasi contoh, lockfile dan sumber skill proyek `.opencode/skills` ikut repository. Cache Python, dependencies, build, laporan tes, konfigurasi `.env` lokal, token dan sesi tidak ikut.

**Git menyimpan berkas, bukan login layanan, isi database atau sessionStorage browser.** Clone repository tidak menghapus data cloud, tetapi juga tidak menyalin data tersebut. Login GitHub/Clerk/Cloudflare/Supabase pada komputer baru mungkin tetap diperlukan.

## Langkah pada komputer baru

Gunakan Node 24, Python 3 dan Git. Branch perubahan ini adalah `feat/role-portals-and-campus-publishing`; setelah masuk ke main, gunakan main.

~~~sh
git clone https://github.com/PaKu211/frontend-magangkuy.git
cd frontend-magangkuy
git switch feat/role-portals-and-campus-publishing
npx pnpm@10 install --frozen-lockfile
npm run dev
~~~

`pnpm-lock.yaml` adalah lockfile yang tersedia; instalasi frozen memakai versi dependensi yang tercatat. Script npm tetap bisa dijalankan setelah instalasi pnpm. Jangan mengganti package manager/lockfile hanya karena berpindah komputer.

Buka `http://localhost:3000`. Tanpa environment akun, katalog lokal memakai fixture; `/portal` menjelaskan ketika layanan akun belum tersedia. Pengujian PostgreSQL native memerlukan Bash dan PostgreSQL, misalnya runner Linux. Windows tanpa WSL yang berfungsi tetap dapat menjalankan frontend, Vitest/PGlite dan Chromium.

## Konfigurasi layanan

1. Gunakan vault/password manager atau secret manager layanan untuk mengambil konfigurasi pada perangkat baru.
2. Salin `.env.example` menjadi `apps/web/.env.local`, lalu isi variabel yang benar-benar diperlukan. File lokal ini diabaikan Git.
3. Untuk login dan API akun lokal: publishable key Clerk pada `VITE_CLERK_PUBLISHABLE_KEY`, issuer yang cocok, `APP_ORIGIN` sesuai origin browser, `AUTH_ENABLED=true`, koneksi database runtime melalui `DATABASE_URL`. Jangan memakai role pemilik database.
4. Publikasi memerlukan `CAMPUS_ENABLED=true` dan migrasi sampai 014; profil workspace juga memakai `VITE_PERSONAL_WORKSPACE_ENABLED=true`. Modul lain memiliki flag masing-masing. Jangan menyalakan semuanya hanya untuk menghilangkan pesan belum tersedia.
5. Build Vite membaca environment ketika build, bukan setelah build selesai. Konfigurasi Worker disimpan sebagai binding/secret layanan, bukan otomatis diambil dari file lokal Vite.
6. Clerk yang dipakai saat ini adalah development. Konfigurasi role/MFA tetap berada pada instance cloud; lihat [panduan peran](CLERK-ROLES.md). Target admin ditetapkan sendiri oleh pemilik, tidak ditulis sebagai email dalam kode.

Nama variabel dan lokasi konfigurasi:

| Kebutuhan | Variabel / sumber | Cara pindah |
|---|---|---|
| Login frontend | `VITE_CLERK_PUBLISHABLE_KEY` | Dashboard Clerk, instance yang sama; key ini publishable |
| Verifikasi sesi | `CLERK_ISSUER`, `APP_ORIGIN` | Konfigurasi lingkungan; origin lokal harus cocok |
| Database API | `DATABASE_URL` / Hyperdrive | Secret manager; jangan commit connection string |
| Storage dan scanner | Binding pada adapter, bucket dan layanan pemindai | Provision/otorisasi perangkat dan layanan secara terpisah |
| Telemetri | Variabel Sentry yang ada dalam `.env.example` | Konfigurasi proyek; jangan menyalin token administrasi ke frontend |
| Operasi cloud | Login CLI/MCP | Autentikasi perangkat baru; cookie/tokens bukan artefak source |

Membagikan token/sesi lewat Git tidak membuat akses permanen: token bisa kedaluwarsa, dicabut atau terikat perangkat. Untuk mobilitas, gunakan akun layanan yang tepat, akses cloud terpusat dan vault yang dapat digunakan pada kedua perangkat.

## Data yang tidak ikut clone

- **Lamaran contoh per tab:** sebelum menutup tab lama, buka Lamaran → Cadangan → ekspor JSON. Pindahkan berkas melalui penyimpanan privat lalu impor pada perangkat baru. Ekspor ini hanya mencakup lamaran, riwayat dan catatan yang didukung skema; bukan seluruh aplikasi.
- **Bookmark, jadwal, metadata dokumen dan simulasi portal:** tidak semuanya termasuk ekspor JSON tersebut. Jangan menganggap cadangan lamaran sebagai backup lengkap sessionStorage. Pertahankan tab/perangkat lama sampai data yang dibutuhkan telah ditinjau.
- **Database cloud:** tetap berada di proyek cloud, tidak ikut repository. Untuk bekerja pada salinan terisolasi, minta backup yang diizinkan dan ikuti [operasi](OPERATIONS.md); jangan menaruh dump berisi data pribadi di Git.
- **PDF/object storage:** dicadangkan terpisah beserta metadata/manifest. Cadangan SQL saja tidak membawa berkas PDF.
- **Login:** akun tetap ada di Clerk, tetapi sesi browser baru perlu autentikasi. Jangan memindahkan cookie, profil browser atau cache token melalui repository.

## Pemeriksaan singkat

~~~sh
python3 tools/check_docs.py
npm run typecheck
npx vitest run tests/core.test.ts tests/publishing.test.ts packages/db/publishing.test.ts
npx vite build apps/web
npx playwright install chromium
npx playwright test tests/role-portal.e2e.ts tests/publishing.e2e.ts --project=320 --project=1440
~~~

`npm run check` menjalankan suite penuh dan lebih lama; tidak diperlukan untuk sekadar membuka proyek. Test browser memakai hasil build terakhir. Konfigurasi CI yang sudah ada tetap berlaku untuk PR/main.
