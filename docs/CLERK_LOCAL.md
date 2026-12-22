# Menyiapkan Clerk untuk development lokal

Konfigurasi ini hanya untuk komputer pengembang. Jangan menaruh key di Git, issue, log, tangkapan layar atau chat. File `apps/web/.env.local` diabaikan Git. Jangan salin key produksi atau key staging ke file ini.

## Prasyarat

- Node versi `.node-version` dan pnpm sesuai `package.json`.
- Aplikasi Clerk development yang sudah dipilih pemilik. Jangan membuat aplikasi pengganti.
- Akses CLI Clerk pada komputer pemilik. Bila CLI belum login, pemilik menjalankan `pnpm dlx clerk@latest auth login` di terminal lokalnya.

## Variabel lokal

Buat `apps/web/.env.local` secara manual atau gunakan CLI Clerk setelah memeriksa target aplikasinya. Isi variabel berikut langsung dari instance **Development** yang dipilih; panduan ini sengaja tidak mencantumkan nilai:

```dotenv
VITE_CLERK_LOCAL_ENABLED=true
VITE_CLERK_PUBLISHABLE_KEY=
CLERK_ISSUER=
APP_ORIGIN=http://127.0.0.1:5173
AUTH_ENABLED=true
```

`VITE_CLERK_PUBLISHABLE_KEY` harus berawalan `pk_test_`. `CLERK_ISSUER` adalah issuer untuk JWT instance yang sama. `APP_ORIGIN` harus sama persis dengan origin yang dipakai membuka browser. Jangan menambah `VITE_` pada issuer maupun variabel server. Jangan setel `PERSONAL_ENABLED`, `DOCUMENTS_ENABLED`, `VITE_PERSONAL_WORKSPACE_ENABLED` atau flag tulis untuk uji login.

Jalankan `pnpm dev`, buka `/ruang-kerja`, lalu periksa status login. Masuk dan buat akun membuka dialog Clerk development. Setelah masuk, UI menampilkan identitas sesi tetapi menjelaskan bahwa identitas Clerk belum sama dengan UUID internal Magangkuy. Tidak ada mutasi akun selama flag workspace tetap mati.

## Batas dan pemulihan

- Provider Clerk hanya dipasang oleh Vite development dengan flag lokal aktif dan `pk_test_`. Tidak mengubah `wrangler.staging.jsonc` atau flag server staging.
- Token diminta ulang dari sesi Clerk untuk setiap panggilan privat, dikirim sebagai Bearer, dan tidak disimpan di storage browser. Logout menghapus fungsi sesi dari `window`.
- API tetap memverifikasi tanda tangan, issuer, expiry dan authorized party. PostgreSQL memetakan `(issuer, subject)` ke UUID dan mengikat `app.user_id` pada transaksi yang sama.
- Tanpa key/issuer valid, UI tetap menampilkan konfigurasi belum tersedia. Tanpa database lokal, API akun tidak tersedia; jangan menafsirkan itu sebagai login gagal atau mengaktifkan staging untuk mengatasinya.
- Setelah uji, hapus file lokal bila perangkat bersama digunakan. Untuk memutus integrasi, set `VITE_CLERK_LOCAL_ENABLED=false` dan restart Vite. Bila key pernah masuk log atau Git, rotasi melalui pemilik aplikasi sebelum melanjutkan.

## Keadaan saat dokumentasi ini ditulis

SDK dan jalur tes sintetis telah disiapkan. Clerk CLI belum terautentikasi pada lingkungan agen dan tidak ada konektor Clerk MCP aktif; tidak ada aplikasi, pengguna atau key yang dibuat/diambil dalam pekerjaan ini. Pemilik perlu menyelesaikan autentikasi CLI dan konfigurasi file lokal sebelum login nyata dapat diuji.
