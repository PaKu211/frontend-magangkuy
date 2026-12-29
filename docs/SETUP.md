# Magangkuy dari awal

**Mulai di sini untuk mengembangkan [magangkuy.xyz](https://magangkuy.xyz/jelajah).** Katalog dan akun pribadi publik berjalan di Cloudflare. Portal akademik memiliki basis data dan login sendiri. Jangan memindahkan data di antara keduanya.

## 1. Jalankan versi publik di komputer sendiri

Pasang Git, Node.js 24, pnpm 11 dan Python 3. Gunakan folder yang berisi `wrangler.public.jsonc`. Jika file itu tidak ada, periksa branch. Kode publik yang diperiksa berasal dari `work` pada `131c351`. Perintah baru tersedia setelah perubahan ini masuk ke salinan kerja.

```sh
pnpm install --frozen-lockfile
pnpm setup:public
pnpm dev:public
```

Buka katalog lokal di `http://localhost:8790/jelajah`. Gunakan akun fiktif. Simpan posisi, muat ulang dan pastikan posisi tetap terlihat. Klik simpan tidak mengirim lamaran. Tekan Ctrl+C untuk berhenti.

- `setup:public` membangun frontend, menyimulasikan pengemasan Worker dan menerapkan migrasi ke **D1 lokal**. Bila diminta konfirmasi, pastikan target bertuliskan local. Jalankan lagi setelah perubahan kode atau migrasi.
- `dev:public` menjalankan Worker dari hasil build terakhir. Katalog memerlukan akses internet ke sumber perekrut. Untuk mematikan asisten lokal gunakan `KEENABLE_MODE=off` di `.dev.vars` pada root. Jangan salin rahasia produksi.
- Jika Worker lokal menerima HTTP 503 saat mengambil lowongan, hentikan server lalu jalankan `pnpm dev:snapshot`. Node mengambil katalog publik sekali setiap kali server dimulai, lalu menyimpan salinan di `.wrangler/catalog-local.json` yang diabaikan Git. Alamat dan D1 lokal tetap sama. Hanya daftar lowongan yang memakai salinan. AI mati pada mode ini. Periksa kembali sumber perekrut sebelum memakai informasi yang bisa berubah.
- `pnpm dev` membuka edisi akademik di port 3000. Data demo berada di tab. Untuk uji dengan PostgreSQL lihat [panduan database](DATABASE-GUIDE.md).

## 2. Periksa layanan yang sudah online

```sh
pnpm check:services
pnpm check:services --strict
```

Kedua perintah menghubungi layanan online. Pemeriksaan membaca opsi login tanpa masuk, tidak membuat akun, tidak mengirim email dan tidak menjalankan AI. Mode biasa keluar dengan kode 1 bila API atau katalog publik gagal. Mode ketat juga gagal jika satu saja baris gagal atau belum diuji. Hasil ini hanya mencakup baris yang tercetak.

| Bagian | Hasil yang dicari | Jika gagal |
| --- | --- | --- |
| public | Status ok dan posisi unik di katalog | Periksa Worker publik, lalu sumber perekrut. Jumlah posisi berubah setiap hari. |
| academic | Katalog staging persisten dan API akun merespons | Cek proyek Supabase demo dan binding Worker akun. Uji login dan akses data secara terpisah. |
| clerk | DNS, Frontend API, Google, email, JWKS, Worker dan halaman masuk lulus | Ikuti langkah 3. Selama belum aktif gunakan akun pribadi yang ada. |
| routing | Tujuan akun dan aturan zona keduanya dapat dibaca | Jika token tidak tersedia di proses lokal, hasilnya BELUM DIUJI. Jalankan dari lingkungan pengelola yang sudah menyediakan ROUTING_API_TOKEN. Jangan kirim token ke chat. |

**Pemeriksaan terpisah sebelum rilis**

| Layanan | Yang diperiksa | Batas pemeriksaan |
| --- | --- | --- |
| Cloudflare | Worker `magangkuy-public`, D1 `magangkuy-personal` dan migrasi 0001–0006 | Cocokkan dengan [konfigurasi](../wrangler.public.jsonc). Uji simpan dan buka ulang pada dua perangkat. |
| Sentry | [Monitor API publik](https://luthfi-ar.sentry.io/monitors/2996174/) setiap 5 menit, ambang 3 kegagalan dan 2 keberhasilan | Monitor hanya menguji HTTP health. Cek katalog, login dan galat aplikasi terpisah. Pengiriman kejadian staging memakai konfigurasi sendiri. |
| Keenable | Buka satu posisi dan pilih Ringkasan. Cocokkan isi dengan sumber dan periksa kuota di konsol penyedia. | Respons dapat berasal dari cache enam jam. Mode auto menggunakan kunci organisasi bila tersedia. Lihat [batas biaya dan rotasi](PUBLIC-OPERATIONS.md#keenable-dan-biaya). |
| Supabase | Proyek `magangkuy-demo`, skema `mk`, akun uji lewat Hyperdrive | Hanya data sintetis. Sebelum pilot institusi perlu lingkungan terpisah, MFA, uji isolasi pengguna, pemulihan cadangan dan persetujuan kampus. |

## 3. Selesaikan integrasi yang belum aktif

1. **Clerk dan Google.** Buat instance Production untuk `magangkuy.xyz` di [dasbor Clerk](https://dashboard.clerk.com/). Salin record yang ditampilkan di Domains ke Cloudflare DNS. Untuk CNAME Clerk pilih DNS only. Tunggu verifikasi domain dan sertifikat. Aktifkan email terverifikasi dan Google dengan OAuth produksi serta callback persis dari Clerk. Jalankan `pnpm check:clerk:before`. Setelah pemeriksaan penyedia lulus, pasang publishable key live sesuai [panduan Clerk](PUBLIC-OPERATIONS.md#clerk-dan-google). Jalankan `pnpm check:google`, lalu uji login, batal, keluar, serta pemulihan data akun A setelah akun B. Jangan menghubungkan pemilik akun otomatis hanya karena email sama.
2. **Penerusan Gmail.** Periksa izin Email Routing pada cakupan akun dan zona untuk token Worker. Riwayat terakhir mencatat HTTP 403 saat membaca tujuan akun. Setelah kedua pemeriksaan lulus, uji satu alamat dengan persetujuan pemilik. Ikuti [panduan email](STUDENT-EMAIL.md). Pengiriman verifikasi lewat Resend merupakan layanan terpisah.
3. **Keenable.** Rotasi kunci yang pernah berada di konfigurasi teks biasa. Pasang pengganti sebagai Worker secret, periksa penggunaan dari uji terkendali, lalu cabut kunci lama. Jangan menyimpan kunci di Git atau variabel VITE.

## 4. Kembangkan dan uji

| Perubahan | Mulai dari | Uji |
| --- | --- | --- |
| Katalog dan asisten | [Worker publik](../apps/api/src/public.ts), [panel AI](../apps/web/src/public-summary.tsx) | `pnpm test` dan `pnpm check:public` |
| Akun D1 | [API akun](../apps/api/src/public-accounts.ts), [migrasi awal](../packages/db/personal-d1/0001_personal.sql) | Dengan server lokal aktif dan Chromium Playwright terpasang, jalankan `node tests/public-password.mjs` |
| Akun akademik | [Ruang kerja](../apps/web/src/workspace.tsx), [uji sesi](QA.md#m183--pemulihan-pilihan-dan-simpanan) | `pnpm test:account` memakai Clerk tiruan |
| Konfigurasi layanan | [Pemeriksa](../tools/check-services.mjs) dan [tes](../tests/services.test.mjs) | `node --test tests/services.test.mjs` |

Sebelum membuat PR jalankan `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm check:public`, `python3 tools/check_docs.py` dan `python3 tools/check_security.py`. Catat hasil serta batas pengujian di [HANDOFF](../HANDOFF.md). Untuk rilis, simpan versi Worker stabil dan periksa pemulihan D1 sesuai [panduan operasi](PUBLIC-OPERATIONS.md). Perintah di panduan ini tidak memublikasikan Worker.

## 5. Jika nanti menambahkan API AI lain

Keenable saat ini mengambil isi halaman perekrut dan mencari tautan. API chat biasa belum tentu dapat membaca URL. Pertahankan pengambilan sumber di server dan pisahkan tahap pembuatan jawaban. Gunakan kontrak respons yang sama agar UI tidak perlu mengenali setiap penyedia.

- Mulai dengan ringkasan saja di staging. Gunakan teks lowongan publik yang sudah divalidasi. Jangan menyertakan CV, identitas, catatan, cookie atau token.
- Tentukan penyedia dan model di Worker, simpan kunci sebagai secret, tetapkan batas biaya harian, waktu tunggu, dan batas keluaran. Pisahkan cache per penyedia, model, tugas dan versi sumber.
- Uji dengan contoh tetap, bandingkan fakta terhadap sumber dan ukur biaya. Jika gagal, tampilkan tautan asli tanpa mencoba penyedia berbayar lain secara otomatis. Pertahankan jalur manual dan opsi mematikan AI.

Ini rencana pengembangan. Belum ada penyedia AI tambahan yang diaktifkan.
