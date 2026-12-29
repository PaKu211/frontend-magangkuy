# Mengelola Magangkuy publik

[README](../README.md) · [Status produksi](PRODUCTION-READINESS.md) · [Kontrak HTTP](API.md) · [Pengujian](QA.md) · [Migrasi](DATABASE.md#d1-pribadi)

Worker `magangkuy-public` menjalankan [kode publik](../apps/api/src/public.ts) dan menyajikan hasil `pnpm build:public`. Gunakan [wrangler.public.jsonc](../wrangler.public.jsonc) untuk semua perintah Wrangler di bawah. Konfigurasi bawaan repositori menunjuk layanan lain.

| Pengaturan | Lokasi | Dampak |
| --- | --- | --- |
| `KEENABLE_MODE` | vars di Git | `auto`, `keyed`, `public` atau `off` |
| `KEENABLE_API_KEY` | Worker secret | Akses kuota organisasi Keenable |
| `EMAIL_FROM` dan `EMAIL` | Konfigurasi Worker | Alamat pengirim dan binding Cloudflare |
| `RESEND_API_KEY` | Worker secret | Kunci pengiriman khusus domain |
| `CLERK_PUBLISHABLE_KEY` | Binding Worker melalui secret put | Nilai publik yang dapat dikirim ke browser. Hanya instance live yang cocok diterima. |
| `PERSONAL_DB` | Binding D1 | Data pribadi, identitas dan sesi. Tidak terhubung ke PostgreSQL akademik. |

Jangan memasukkan API key ke vars, kode, tangkapan layar, log atau variabel Vite. Simpan rahasia melalui dashboard dengan tipe **Secret** atau masukkan saat Wrangler meminta input. Jangan mencetak nilai untuk memeriksa pemasangan.

## Rilis dan pemulihan

1. Jalankan `pnpm install --frozen-lockfile` di Node 24. Periksa `pnpm exec wrangler --version`. Lockfile mengunci Wrangler 4.177.0. Tinjau perubahan konfigurasi yang disarankan dashboard sebelum menyelaraskan Git. Jangan salin nilai rahasia ke berkas konfigurasi.
2. Jalankan `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:public`, `python3 tools/check_docs.py` dan `python3 tools/check_security.py`. Uji akun di D1 lokal sesuai [QA](QA.md#passkey-publik).
3. Pastikan akun Cloudflare dan target D1 benar. Periksa versi stabil sebelumnya dan ketersediaan pemulihan D1. Tinjau selisih binding serta migrasi sebelum rilis.

```bash
pnpm exec wrangler whoami
pnpm exec wrangler secret list -c wrangler.public.jsonc
pnpm exec wrangler d1 migrations list PERSONAL_DB --remote -c wrangler.public.jsonc
pnpm exec wrangler deploy --dry-run -c wrangler.public.jsonc
```

4. Pada rilis yang disetujui, terapkan migrasi tambahan lebih dulu dengan `pnpm exec wrangler d1 migrations apply PERSONAL_DB --remote -c wrangler.public.jsonc`, lalu `pnpm exec wrangler deploy -c wrangler.public.jsonc`. Jangan unggah `tests/mail-worker.ts`. Periksa daftar secret lagi.
5. Uji `/api/v1/health`, katalog, menu Akun, tugas AI, masuk lintas browser, email sintetis dan penolakan sesi lama. Periksa kedua domain. Catat versi Worker, migrasi terakhir dan hasil di [status produksi](PRODUCTION-READINESS.md).
6. Jika ada regresi, pulihkan versi stabil lewat **Workers → magangkuy-public → Deployments**. Pertahankan tabel dan rute. Pastikan versi tujuan memakai kredensial yang masih berlaku. Jika ragu, rilis ulang kode stabil dengan binding saat ini. Uji akun lama sebelum membuka fitur kembali.

## Keenable dan biaya

Untuk model lain, lihat [pengaturan AI, batas harian dan prosedur rotasi](AI-PROVIDERS.md).

Di [dasbor Keenable](https://app.keenable.ai/console/billing), cek organisasi, kuota tersisa, saldo prabayar dan akhir dukungan. Atur pembatasan belanja sesuai kesepakatan sponsor. Worker tidak menghitung saldo atau memperpanjang kredit. Kurasi CLI dapat berbagi kuota. Batas CLI tidak membatasi trafik Worker.

Untuk rotasi, buat kunci baru di organisasi yang tepat dan jalankan `pnpm exec wrangler secret put KEENABLE_API_KEY -c wrangler.public.jsonc`. Uji satu posisi yang belum di-cache lalu periksa penggunaan di penyedia sebelum mencabut kunci lama. Jika suatu kunci pernah disimpan sebagai teks biasa, rotasi karena riwayat konfigurasi sebelumnya mungkin tetap ada.

- `auto` memilih endpoint berkunci saat secret terpasang. Tanpa secret, endpoint publik digunakan.
- `keyed` tanpa secret mengembalikan 503. Kegagalan layanan atau respons yang ditolak juga menghasilkan 503. Periksa status penyedia, masa berlaku dan halaman sumber tanpa merekam konten pribadi.
- Saat kuota hendak habis, ubah mode ke `public` atau `off`, lalu rilis ulang. Mode publik memakai endpoint tanpa kunci. Mode mati menolak permintaan baru termasuk pembacaan cache lewat Worker.
- 429 menandai pembatasan laju lokal. Tunggu satu menit. Cache edge dapat digunakan lintas mode aktif hingga enam jam. Uji cache miss untuk memeriksa kunci baru.

## Resend dan email akun

[Domain Resend](https://resend.com/domains) harus menunjukkan `auth.magangkuy.xyz` terverifikasi. Pertahankan SPF, DKIM, MX dan record verifikasi yang diterbitkan penyedia. Jangan mengganti record Cloudflare yang terpisah. Pelacakan buka dan klik dinonaktifkan. Gunakan kunci **Sending access** khusus domain tersebut.

Pasang melalui `pnpm exec wrangler secret put RESEND_API_KEY -c wrangler.public.jsonc`. Gunakan alamat simulasi Resend berlabel unik untuk uji, periksa status di log dan hapus akun sintetis sesudahnya. Jangan salin tautan pemulihan ke laporan. Respons 202 dari lupa sandi selalu sama untuk email berformat valid. Respons ini tidak membuktikan pengiriman.

Pada 503, periksa domain, izin kunci, kuota dan status API. Worker memakai `redirect: "manual"` dan batas waktu tujuh detik. Kegagalan tidak memicu percobaan kedua lewat Cloudflare. Tanpa secret Resend, binding Cloudflare saat ini hanya menerima tujuan terverifikasi. Sebelum rotasi, siapkan kunci pengganti dan cabut kunci lama sesudah uji pengiriman. Ringkasan lamaran memerlukan email lokal terverifikasi. Batas satu permintaan per jam tetap berlaku bila penyedia gagal.

## Clerk dan Google

1. Di [Clerk Dashboard](https://dashboard.clerk.com/), buka aplikasi Magangkuy. Pilih **Development → Create production instance → Clone development settings** untuk `magangkuy.xyz`. Bila Production sudah ada, gunakan instance itu. Akun uji dan koneksi SSO tidak disalin. Di **Domains**, salin semua nama dan target CNAME yang diminta ke Cloudflare dengan **DNS only**. Hindari akhiran domain ganda. Jangan hapus wildcard atau ubah MX. Klik verifikasi DNS di Clerk dan tunggu sertifikat aktif. Pastikan Frontend API dan JWKS di `clerk.magangkuy.xyz` merespons 200.
2. Aktifkan email, sandi, verifikasi dan pemulihan di Production. Buka [SSO connections](https://dashboard.clerk.com/~/user-authentication/sso-connections) → **Add connection → For all users → Google**. Aktifkan **Enable for sign-up and sign-in** dan **Use custom credentials**. Salin **Authorized Redirect URI**. Di [Google Auth Platform](https://console.cloud.google.com/auth/clients), pilih proyek Magangkuy, lengkapi Branding, Audience dan kontak, lalu **Clients → Create client → Web application**. Isi **Authorized JavaScript origins** dengan `https://magangkuy.xyz` dan **Authorized redirect URIs** dengan URI persis dari Clerk. Simpan Client ID dan Client Secret langsung di Clerk. Gunakan akun penguji saat Testing. Setelah uji berhasil, publikasikan aplikasi OAuth bagi pengguna eksternal sesuai persyaratan Google. Jangan aktifkan jalur Google langsung bersamaan.
3. Pastikan token sesi Clerk memuat `azp` origin utama, `sid` dan `fva`. Jalankan `pnpm exec wrangler secret put CLERK_PUBLISHABLE_KEY -c wrangler.public.jsonc` dengan publishable key live. Worker hanya menerima domain frontend tersebut dan origin utama. Jangan memasang kunci test di produksi. Kunci privat Clerk tidak diperlukan untuk verifikasi JWKS.
4. Uji pendaftaran, Google, pembatalan, verifikasi dan lupa sandi di Clerk. Untuk akun lama, masuk dahulu lalu pilih **Hubungkan Clerk** dalam lima menit. Konfirmasikan identitas yang tampil. Uji perangkat kedua serta penolakan penautan lintas akun. Pelanggan lama tetap dapat masuk dengan sandi lokal. Pendaftaran sandi lokal di domain utama ditutup saat Clerk aktif.
5. Setelah pertukaran, aplikasi mengakhiri sesi Clerk dan memakai cookie D1 tujuh hari. Pencabutan di Clerk saja tidak langsung mencabut cookie D1. Menghapus ruang data Magangkuy tidak menghapus identitas eksternal. Email autentikasi Clerk dikendalikan Clerk. Resend melayani akun lokal dan ringkasan pengguna yang memenuhi syarat.

Untuk menonaktifkan jalur ini, lepaskan binding publishable key. Siapkan akses alternatif bagi pengguna yang hanya memiliki Clerk terlebih dahulu. Pertahankan pemetaan pemilik di D1. Jangan pernah memetakan pemilik berdasarkan kesamaan email.


### Pemeriksaan tanpa login

Dari root repositori gunakan Node.js 24. Jalankan sesuai urutan berikut.

| Kapan | Perintah | Syarat lulus |
| --- | --- | --- |
| Sebelum memasang kunci publik di Worker | `pnpm check:clerk:before` | CNAME ada, Frontend API dan JWKS merespons, Google dapat dipilih untuk masuk, verifikasi email serta sandi aktif dan Google langsung nonaktif. Binding Clerk boleh kosong. Jika terpasang, kunci harus cocok dengan domain produksi. |
| Setelah memasang kunci | `pnpm check:clerk` | Pemeriksaan awal, kunci live untuk domain yang benar dan halaman masuk HTML dengan HTTP 200. |
| Sebelum mencoba akun | `pnpm check:google` | Setelah pemeriksaan lengkap lulus, Chromium membuka katalog publik dan mengikuti tombol masuk sampai pengalihan HTTPS ke Google. Peramban ditutup sebelum mengisi identitas. |

Pasang Chromium untuk pengujian dengan `pnpm exec playwright install chromium` bila diperlukan. Untuk menguji lingkungan development secara terpisah, jalankan `node tests/pilot-browser.mjs`. Perintah ini menggunakan `uji.magangkuy.xyz` dan juga menguji simulator email. Pengujian browser memulai alur OAuth tanpa menyelesaikannya.

Jika Google menampilkan **Missing required parameter: client_id**, buka koneksi Google di Clerk Production. Aktifkan **Use custom credentials** dan simpan Client ID serta Client Secret dari klien OAuth bertipe Web application langsung di Clerk. Origin JavaScript adalah `https://magangkuy.xyz`. Callback produksi yang teramati adalah `https://clerk.magangkuy.xyz/v1/oauth_callback`. Cocokkan dengan tampilan terbaru Clerk. Jangan menambahkan GOOGLE_CLIENT_ID ke Worker karena itu mengaktifkan jalur login Google terpisah. Pemeriksaan opsi Google di Clerk tidak dapat membuktikan kredensial telah tersimpan.

Pemeriksa mengharapkan CNAME `frontend-api.clerk.services`. Jika resolver sistem merespons ENOTIMP, pemeriksa meminta CNAME publik melalui DNS over HTTPS Cloudflare. Jika Frontend API dan JWKS mengembalikan 521, periksa CNAME khusus di Cloudflare dan status sertifikat di Clerk. Wildcard pada zona bisa membuat nama domain terjawab meskipun record Clerk belum ada. Bandingkan setiap target dengan **Domains** di Clerk. Jika Google menampilkan `redirect_uri_mismatch`, salin ulang **Authorized Redirect URI** dari koneksi Google di instance Production ke klien Web di Google Auth Platform. Jangan gunakan URL halaman masuk sebagai pengganti callback. Simpan Client Secret langsung di Clerk.

Setelah semua hasil OK, uji di jendela privat melalui Masuk → Clerk → Google. Pastikan halaman kembali ke domain utama, identitas yang ditampilkan benar dan tombol Lanjutkan membuka data D1. Simpan satu posisi lalu masuk dari browser kedua. Periksa simpanan dan pembatalan OAuth. Untuk pemilik data lama uji jalur Hubungkan Clerk sebelum mencoba login Google mandiri.

[Dokumentasi rilis Clerk](https://clerk.com/docs/guides/development/deployment/production) · [Google OAuth melalui Clerk](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google) · [Rencana email mahasiswa](STUDENT-EMAIL.md)

## Uji terpisah

[Worker uji](../wrangler.pilot.jsonc) melayani hanya `uji.magangkuy.xyz/*`. Gunakan `pnpm build:pilot` dan `pnpm exec wrangler deploy --dry-run -c wrangler.pilot.jsonc`. Untuk lingkungan uji yang disetujui, jalankan migrasi `PILOT_DB` dengan konfigurasi yang sama. Sediakan `CLERK_TEST_KEY` berupa publishable key instance development melalui binding secret. Gunakan `pnpm exec wrangler deploy -c wrangler.pilot.jsonc` dan jalankan `node tests/pilot-browser.mjs`. Jangan mengalihkan domain utama ke Worker ini. Tidak ada secret Resend, Keenable atau binding D1 utama.

Uji akun dengan data fiktif. Clerk membuat identitas development jika pengguna melanjutkan OAuth. Setelah konfirmasi, Worker memverifikasi token dan menukar sesi untuk data D1 pengujian. Penghapusan akun D1 tidak menghapus identitas Clerk. Untuk menghentikan pilot, lepas hanya rute uji. Pertahankan data sampai retensi disepakati.

## Penerusan Gmail

Ikuti [aktivasi, pemeriksaan izin dan rollback surat mahasiswa](STUDENT-EMAIL.md). Worker surat menggunakan D1 yang sama, tanpa kunci Resend, akses HTTP atau aturan catch-all.
