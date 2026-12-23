# Menyiapkan Clerk untuk development lokal

Konfigurasi ini hanya untuk komputer pengembang. Jangan menaruh key di Git, issue, log, tangkapan layar atau chat. File `apps/web/.env.local` dan `apps/web/.env.development.local` diabaikan Git. Jangan salin key produksi atau key staging ke file ini.

## Prasyarat

- Node versi `.node-version` dan pnpm sesuai `package.json`.
- Aplikasi Clerk Development yang dipilih pemilik: `app_3NltKUjUloZlYq01UNM9htWZHBO`. Jangan membuat aplikasi pengganti atau mengganti aplikasi yang sudah tertaut tanpa konfirmasi.
- Akses CLI Clerk pada komputer pemilik. Dashboard tidak mengautentikasi CLI. Bila CLI belum login, pemilik menjalankan `pnpm dlx clerk@latest auth login` di terminal lokalnya.

## Variabel lokal

Gunakan `apps/web/.env.development.local` untuk konfigurasi Clerk Development; file ini diabaikan Git dan tidak mengubah `apps/web/.env.local` yang dapat berisi konfigurasi Sentry. Isi variabel berikut dari instance **Development** yang dipilih; panduan ini sengaja tidak mencantumkan key atau issuer:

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

SDK dan jalur tes sintetis telah disiapkan. Pada 23 Desember 2026, Clerk CLI tertaut ke aplikasi Dashboard `app_3NltKUjUloZlYq01UNM9htWZHBO` (Magangkuy), instance Development saja. Key ditarik hanya dari aplikasi itu ke `apps/web/.env.development.local`; file diabaikan Git dan dipisahkan dari `.env.local`. Flag lokal diaktifkan dengan issuer Development yang diturunkan dari publishable key tanpa mencetak key. `clerk doctor` mengonfirmasi aplikasi dan key Development terjangkau/terdeteksi; tidak ada aplikasi atau pengguna uji yang dibuat oleh agen. Plugin `clerk/skills` dipasang lewat fallback untuk Cursor dan perlu reload agent tools untuk memuat 22 skill serta MCP. Node `24.24.0`, pnpm `11.25.0`; typecheck dan tujuh tes sesi sintetis lulus. Seluruh `pnpm test` belum lulus: 66 tes lulus dan tiga tes PGlite gagal timeout (30–60 detik). `pnpm build` lolos typecheck lalu macet saat `vite build` mentransformasi client hingga timeout 12 menit; build belum terverifikasi. Pemilik kemudian mengonfirmasi login berhasil melalui browser. Akses internet sementara lewat Tailscale Funnel dihentikan setelah login; Funnel dan Serve saat ini tidak memiliki konfigurasi. Proses Vite development juga dihentikan atas permintaan pemilik dan port 5173 tidak lagi listen. `APP_ORIGIN` lokal kembali ke `http://127.0.0.1:5173`. Tes suite tidak diulang atas permintaan pemilik. Jangan mengirim key atau tautan akses privat melalui chat.
