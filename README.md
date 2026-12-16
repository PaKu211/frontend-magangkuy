# Magangkuy

Portal magang simulasi mahasiswa ITTS. Proyek FrontendLab ini melanjutkan halaman login minggu ke-9 menjadi aplikasi React, Vite, Node.js dan SQLite. Acuan tampilan ada di [Figma Magangkuy](https://www.figma.com/design/46TY5tBEKQLVLMLKOnYMnJ/).

## Menjalankan demo lokal

Gunakan Node.js 24 LTS atau lebih baru. Pada Windows, buka Jalankan.cmd dari folder yang sudah diekstrak. Jika folder dist sudah disertakan, cukup jalankan `node demo.js` tanpa memasang dependensi. Untuk salinan baru dari GitHub, jalankan dari direktori proyek

```sh
npm ci
npm run build
node demo.js
```

Buka http://127.0.0.1:3000 dan pilih **Coba demo**. Terminal harus tetap terbuka. Tekan Ctrl+C untuk berhenti. Jangan membuka index.html langsung karena aplikasi membutuhkan API.

1. Cari Nusantara, simpan posisi Frontend Developer Intern lalu buka Tersimpan. Lowongan ini memiliki tenggat H−3 saat basis data pertama kali dibuat.
2. Buka detail dan pilih Lamar sekarang. CV contoh sudah tersedia. Centang persetujuan dan kirim lamaran. Cek riwayat.
3. Buka http://127.0.0.1:3000/#mitra di jendela privat. Masukkan kunci sementara yang tampil di terminal. Ubah status menjadi Wawancara atau terbitkan lowongan baru.
4. Kembali ke jendela mahasiswa. Tunggu hingga 30 detik atau muat ulang. Periksa riwayat dan ikon lonceng.
5. Untuk mencoba akun persisten, keluar melalui Profil, buat akun dan simpan kode pemulihan yang muncul sekali. Unggah CV serta portofolio opsional berupa PDF contoh, masing-masing maksimal 5 MB.

## Pengembangan dan pengujian

- `npm run dev` menjalankan Vite dengan API lokal. Buka alamat yang tercetak di terminal.
- `npm test` menjalankan uji integrasi Node dengan SQLite dalam memori.
- `npm run build` membuat dist. Jalankan ulang setelah mengubah frontend.
- `npm start` menyajikan dist dan API di loopback. Akses mitra dinonaktifkan kecuali MITRA_KEY diatur ke nilai rahasia dengan panjang minimal 16 karakter. Mode demo membuat kunci sementara setiap mulai.
- PORT mengubah port server. MAGANGKUY_DB mengatur lokasi SQLite. Default ada di folder pengguna dengan nama .magangkuy.sqlite. Gunakan lokasi baru untuk mengulang data awal tanpa menghapus data lama. Untuk uji sekali pakai gunakan nilai :memory:.
- Jangan taruh basis data atau rahasia dalam folder yang disajikan oleh web server.

## Struktur

| Berkas | Tanggung jawab |
| --- | --- |
| src/App.jsx | Navigasi hash, state sesi dan filter, permintaan API, bantuan, notifikasi |
| src/Account.jsx | Autentikasi, profil, dokumen, portal mitra |
| src/Jobs.jsx | Direktori, pencarian, penyimpanan, detail, tinjauan, konfirmasi, riwayat |
| src/style.css | Tata letak responsif, navigasi bawah, fokus keyboard |
| api.js | Akun, sesi, hak akses, status, pengingat dan SQLite |
| seed.js | Dua belas lowongan contoh dengan tenggat relatif saat inisialisasi dan PDF demo |
| server.js | Server lokal untuk hasil build |
| tests/api.test.js | Uji akun, dokumen, lowongan, notifikasi dan lamaran |

## Batas simulasi

Gunakan hanya identitas dan berkas contoh. Lamaran tidak dikirim ke perusahaan nyata. Portal mitra mewakili satu perusahaan, PT Nusantara Digital. Data demo tetap ada di SQLite setelah keluar, tetapi sesi demo baru memperoleh profil baru. Berkas yang sudah dilampirkan tetap terkait dengan lamaran walaupun diganti di profil. Tautan unduh berlaku 15 menit dan memerlukan sesi pengguna yang berhak.

Pengingat H−3 dan H−1 dihitung menurut tanggal WIB ketika aplikasi mengambil data pada hari tersebut. Tidak ada email, push di latar belakang atau pengiriman susulan bila pengguna tidak membuka aplikasi sepanjang hari pengingat. Daftar contoh tidak menggeser tanggal setiap kali server dimulai.

Versi ini untuk demonstrasi lokal melalui HTTP. Penerapan publik memerlukan HTTPS, konfigurasi cookie Secure, verifikasi identitas, pengelolaan organisasi mitra, pemeriksaan keamanan unggahan dan kebijakan retensi. Belum ada sertifikasi WCAG atau pengukuran Lighthouse pada 100 lowongan.
