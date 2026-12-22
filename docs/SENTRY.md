# Sentry untuk browser React dan Cloudflare Worker

Proyek Sentry yang dipilih adalah `magangkuy`. Integrasi yang sudah ada di `packages/contracts/monitor.ts` mengirim envelope Sentry berisi kategori tetap dan ID korelasi. Frontend memanggilnya untuk error browser/katalog; Hono Worker memanggilnya untuk respons 5xx dan tugas pemeliharaan. Integrasi ini sengaja tidak mengirim stack trace, pesan exception, URL, query, body, identitas, token, nama, atau isi dokumen. Session Replay, tracing, profiling dan source maps tidak diaktifkan.

## Development lokal

1. Jalankan `cp apps/web/.env.example apps/web/.env.local`. File `.env.local` diabaikan Git.
2. Dari Sentry, salin Default DSN proyek `magangkuy` ke `VITE_SENTRY_DSN` dan `SENTRY_DSN`. DSN adalah alamat ingest publik; jangan menaruhnya di issue, log, screenshot atau commit.
3. Isi `VITE_SENTRY_RELEASE` dan `SENTRY_RELEASE` dengan SHA pendek commit yang sedang diuji, misalnya `abcdef1`. Pakai `demo` untuk environment lokal.
4. Awali dengan sampling `0`. Untuk satu uji sintetis yang disetujui, ubah kedua sample rate menjadi `1`, jalankan `pnpm dev`, lalu di DevTools jalankan `window.dispatchEvent(new ErrorEvent("error", { message: "synthetic sentry check" }))`. Payload hanya berisi kategori `ui_exception`; teks sintetis tidak dikirim.
5. Periksa issue baru di proyek Sentry dan environment/release-nya. Setelah pemeriksaan, kembalikan sampling ke `0` atau nilai kecil yang pemilik setujui. Jangan menguji dengan data akun atau dokumen nyata.

Vite meneruskan `SENTRY_*` ke API lokal lewat allowlist konfigurasi. Tanpa DSN dan release valid, pengiriman mati. Nilai sample rate nol mematikan pengiriman.

## Cloudflare Worker

Worker menerima `SENTRY_DSN`, `SENTRY_RELEASE`, `SENTRY_ENVIRONMENT` dan `SENTRY_SAMPLE_RATE` sebagai binding `vars` atau secrets environment. Ini belum dipasang ke staging atau produksi. Konfigurasi staging yang ada mempertahankan sampling nol. Jangan mengaktifkan sampling, menulis ke konfigurasi cloud, atau deploy sebelum pemilik menyetujui environment, kuota, retensi dan penerimaan event sintetis. Jangan menaruh DSN maupun nilai lain di konfigurasi Wrangler yang dicommit.

Tes `tests/monitor.test.ts` memakai transport tiruan untuk memeriksa envelope, kategori tetap, request ID dan kondisi mati. Itu bukan bukti ingest nyata. Verifikasi ingest browser/Worker memerlukan konfigurasi lokal/cloud yang berwenang; jangan melaporkan adapter test sebagai event yang diterima Sentry.
