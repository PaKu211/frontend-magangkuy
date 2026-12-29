# Penerusan email mahasiswa

[Magangkuy](https://magangkuy.xyz/jelajah) · [Tampilan di ponsel](screens/alias-320.png) · [Worker penerima](../apps/api/src/student-mail.ts) · [Konfigurasi](../wrangler.mail.jsonc)

## Cara memakai

1. Masuk dan pilih **Akun → Email magang**. Setiap akun pribadi memiliki satu alamat acak, misalnya `mk-0123456789abcdef@mhs.magangkuy.xyz`. Alamat tidak memuat nama pribadi. Akun lama juga mendapat alamat. Pendaftaran di situs tidak membuktikan status mahasiswa suatu kampus.
2. Verifikasi email akun Magangkuy. Jika email itu Gmail, pilih **Aktifkan penerusan**. Untuk email akun lain, masukkan Gmail pribadi dan konfirmasi kode delapan angka. Kode berlaku 10 menit dengan maksimal lima percobaan. Minta kode lagi setelah lima menit. Gmail yang sudah dikonfirmasi tidak bisa diubah lewat aplikasi.
3. Jika Cloudflare mengirim tautan verifikasi, konfirmasikan di Gmail lalu pilih **Cek status penerusan**. Ketika menu menampilkan **Menunggu admin**, admin perlu menambahkan tujuan dan rute. Jangan cantumkan alamat dalam lamaran sampai status **Aktif**.
4. Salin alamat aktif ke formulir perekrut. Periksa Gmail termasuk folder spam. **Jeda penerusan** menolak pesan baru, tanpa menyimpan salinan untuk dikirim nanti. Membalas dari Gmail dapat memperlihatkan alamat pribadi.

## Arsitektur dan biaya

Cloudflare mengelola MX dan SPF hanya untuk `mhs.magangkuy.xyz`. Pengiriman akun di `auth.magangkuy.xyz` tetap terpisah. [Email Routing](https://developers.cloudflare.com/email-service/platform/pricing/) menerima pesan tanpa biaya pada paket Free. Pemrosesan tetap tunduk pada kuota Workers dan D1. Resend dipakai untuk kode verifikasi Gmail tambahan dan email akun sesuai kuota pengirim.

Setiap alamat aktif menggunakan satu aturan **literal** yang mengarah ke Worker `magangkuy-student-mail`. Jangan mengaktifkan catch-all zona. [Batas per domain](https://developers.cloudflare.com/email-service/platform/limits/) saat diperiksa adalah 200 aturan. Periksa sisa kapasitas sebelum menerima angkatan baru. Tidak ada pembelian lisensi, kotak masuk mandiri, penyimpanan isi pesan atau kemampuan membalas dari alias.

Worker memeriksa penerima lengkap, status aktif dan Gmail terkonfirmasi di D1. Ia hanya meneruskan ke tujuan tersebut melalui `message.forward`. Cloudflare juga mensyaratkan tujuan terverifikasi. Hanya waktu sukses terakhir yang dicatat, tanpa isi pesan atau alamat pengirim. Pesan yang salah alamat ditolak. Tidak ada trafik ke Keenable.

## Aktivasi otomatis

1. Gunakan akun Cloudflare dan zona sesuai [konfigurasi publik](../wrangler.public.jsonc). Terapkan [migrasi 0006](../packages/db/personal-d1/0006_routing.sql). Periksa DNS subdomain dan rilis Worker penerima dengan `pnpm exec wrangler deploy -c wrangler.mail.jsonc`. Rilis aplikasi mengikuti [panduan operasi](PUBLIC-OPERATIONS.md).
2. Buat token khusus dengan **Account → Email Routing Addresses → Edit** hanya untuk akun yang digunakan dan **Zone → Email Routing Rules → Edit** hanya untuk zona `magangkuy.xyz`. Sertakan izin baca daftar alamat dan aturan bila terpisah. Cocokkan seluruh ID di Account Resources dengan `ROUTING_ACCOUNT_ID` pada konfigurasi Worker dan ID akun pemilik zona. Nama akun saja bisa membingungkan jika ada beberapa akun. Tidak perlu akses edit DNS, D1 atau akun global.
3. Pasang sebagai **Secret** di `magangkuy-public` melalui `pnpm exec wrangler secret put ROUTING_API_TOKEN -c wrangler.public.jsonc`. Jangan gunakan variabel frontend. Periksa daftar binding tanpa mencetak nilai token. Token ini tidak diperlukan Worker penerima.
4. Saat pengguna meminta aktivasi, server memeriksa tujuan di Cloudflare. Jika belum ada, server meminta email verifikasi tujuan. Pemeriksaan berikutnya oleh pengguna menambahkan aturan hanya setelah Cloudflare mengonfirmasi tujuan. Batasi pemeriksaan ke sekali setiap 30 detik. Aturan yang sudah ada harus aktif dan mengarah tepat ke Worker penerima. Konflik tidak ditimpa. Periksa izin, kuota dan konflik jika status gagal.
5. Untuk uji akhir, gunakan Gmail milik penguji yang disetujui dan kirim dari alamat berbeda. Pastikan Cloudflare menerima pesan, D1 mencatat `last_forward`, Gmail menerima pesan, dan jeda penerusan berfungsi. Server tidak dapat memastikan folder penempatan Gmail.

### Diagnosis izin

Untuk membedakan izin token dari konfigurasi Worker, jalankan `node tools/check-routing.mjs` dengan Node 24 terbaru di lingkungan tepercaya yang mendapatkan `ROUTING_API_TOKEN` dari pengelola rahasia. Jangan menaruh token dalam argumen perintah, berkas proyek atau chat. Pemeriksaan ini hanya membaca daftar tujuan akun dan aturan zona sesuai konfigurasi publik. Hasilnya terbatas pada status HTTP dan kode numerik. Tidak ada alamat yang dicetak, perubahan aturan atau pengiriman email.

- Jika hanya **Tujuan akun** gagal, periksa izin dan cakupan akun. Keberhasilan **Aturan zona** tidak memastikan akses akun.
- Jika kedua pemeriksaan lokal berhasil tetapi Worker gagal, cocokkan token yang dipakai, pembatasan IP dan versi aktif Worker. Mengedit izin token yang sama tidak memerlukan deploy ulang. Token pengganti perlu disimpan sebagai Secret lalu dirilis di Worker publik.
- Dua hasil OK membuktikan akses baca saja. Periksa aktivasi dan aturan penerusan secara terpisah dengan akun uji.

Jika POST alias mengembalikan 503, lihat kode pada respons jaringan. `DESTINATION_READ_403_10000` berarti Cloudflare menolak pembacaan daftar tujuan. Periksa status token, izin **Email Routing Addresses** di tingkat akun, cakupan akun, masa berlaku dan pembatasan IP. Untuk `RULE_READ` atau `RULE_WRITE`, periksa **Email Routing Rules** di tingkat zona. Jika token diganti, perbarui secret Worker dan deploy. Jika hanya mengedit izin, cocokkan waktu penggunaan terakhir token di dasbor dengan waktu uji. Akses sukses melalui konektor admin tidak membuktikan Worker memiliki akses yang sama. Jangan mencatat header Authorization. Status otomatis di API hanya menandakan konfigurasi tersedia. Selalu uji aktivasi hingga status aktif.

## Aktivasi oleh admin tanpa token atau saat izin gagal

Di D1 Console untuk `magangkuy-personal`, operator berwenang dapat meninjau antrean. Jangan mengekspor daftar atau menyalin alamat pribadi ke log.

```sql
SELECT local, gmail, last_check
FROM student_alias
WHERE active = 0 AND confirmed IS NOT NULL AND last_check > 0;
```

Tambahkan Gmail yang tercatat di **Email Routing → Destination addresses**. Setelah pemilik mengonfirmasi dan status menjadi Verified, buat **Custom address** lengkap memakai nilai local dan domain mhs.magangkuy.xyz. Pilih **Send to a Worker → magangkuy-student-mail**. Pastikan alamat literal, aktif, dan tidak mengarah langsung ke Gmail. Cek kembali entri sebelum menjalankan pembaruan terikat berikut. Ganti penanda dengan nilai local yang diperiksa dan waktu permintaan yang sama.

```sql
UPDATE student_alias SET active=1
WHERE local='GANTI_LOCAL' AND last_check=GANTI_WAKTU
  AND last_check>0 AND confirmed IS NOT NULL AND active=0
RETURNING local;
```

Hasil harus tepat satu baris. Untuk akun yang dihapus, D1 langsung menghapus pemetaan. Bersihkan aturan literal yatim setelah mencocokkan alamat dengan D1, tanpa menghapus tujuan Gmail yang mungkin dipakai rute lain. Jangan menggunakan ulang alamat. Untuk rollback, hentikan aktivasi baru, pertahankan D1 dan Worker penerima selama masih ada rute aktif. Lepas hanya aturan per alamat yang terdampak.

## Simulasi terpisah

[Simulasi kotak masuk](https://uji.magangkuy.xyz/surat) memakai data fiktif. Webmail dan balasan di sana tidak mengirim email. [Zoho Mail Free](https://www.zoho.com/mail/zohomail-pricing.html) dibatasi lima pengguna di pusat data tertentu dan tidak mendukung [penerusan otomatis](https://www.zoho.com/mail/help/email-forwarding.html) bagi pengguna gratis baru.
