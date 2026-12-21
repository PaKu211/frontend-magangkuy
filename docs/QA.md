# Matriks penerimaan dan verifikasi

Ini rencana uji. Semua pengujian aplikasi berstatus belum dijalankan sampai ada bukti CI atau pengujian manual pada commit tertentu. Gunakan fixture [database](DATABASE.md) dan jam yang dapat dikendalikan. Setiap baris mencakup jalur berhasil dan batas yang harus diperiksa.

| Tes | Hasil | SRS | Skenario dan pemeriksaan |
|---|---|---|---|
| T01 | P1 | F01 | Login dari detail dua kali menghasilkan satu user. Redirect luar ditolak. Keluar lalu masuk akun B tanpa cache A |
| T02 | P1 | F02 | Ubah timezone, coba sertakan role admin. Validasi menolak field dan DB tidak mengubah peran |
| T03 | P1 | F03 | Gabungkan dua mode dan kota, pindah halaman saat ada posisi baru. Tidak ada pengulangan dan draf tidak terlihat |
| T04 | P1 | F04 | Uji tepat satu detik sebelum, pada dan setelah closes_at WIB. Status tutup konsisten di UI dan API |
| T05 | P1 | F05 | Klik dua kali, refresh, lepas, pulihkan. Paksa gagal jaringan dan pastikan hitungan kembali benar |
| T06 | P2 | F06 | Catat lowongan tanpa URL atau nominal. Membuka tautan tidak mengirim. Periksa tidak ada listing, email atau akses pihak lain |
| T07 | P2 | F07 | Dua tab mengirim perubahan versi sama. Tepat satu berhasil, satu 412. Riwayat kontinu dan terminal terlindungi |
| T08 | P2 | F08 | Jam 23.59 WIB lalu tengah malam. Tugas berpindah kelompok tanpa dihitung dua kali |
| T09 | P2 | F09 | Arsipkan lalu pulihkan. Perekrut yang sah sekalipun tidak menerima notes atau archived_at |
| T10 | P2 | F10 | Jalankan dua pekerja dan ulang setelah crash. Satu notifikasi. Reschedule tidak mengirim jadwal lama |
| T11 | P2 | F11 | Ekspor dua pengguna terpisah, nilai menyerupai formula aman. Batal autentikasi ulang tidak membuat ekspor |
| T12 | P3 | F12 | PDF tepat batas, satu byte lebih, isi tidak cocok, scanner gagal, URL kedaluwarsa dan akses lintas akun |
| T13 | P3 | F13 | Uji 50 teks sintetis termasuk tanggal ambigu dan instruksi sisipan. Target ≥90% nilai benar per bidang terisi, hitung nilai rekaan terpisah. Provider mati tetap bisa manual |
| T14 | P4 | F14 | Draf tidak publik. Mitra tak dapat menyetujui sendiri. Ubah syarat material dan pastikan perlu persetujuan baru |
| T15 | P4 | F15 | Klik bersamaan dengan key sama dan berbeda, cek satu pengajuan, satu event dan satu outbox per kanal. Ubah CV, lampiran lama tetap |
| T16 | P4 | F16 | Cabut assignment di tengah sesi. Permintaan berikut ditolak. Mahasiswa tidak dapat menetapkan hasil resmi seleksi |
| T17 | P4 | F17 | Lapor dua kali, cek antrean moderator kampus sendiri dan kerahasiaan pelapor |
| T18 | P4 | F18 | Tolak admin tanpa MFA, eskalasi diri dan akses lintas kampus. Agregat 4 disembunyikan, 5 sesuai izin |

## Lapisan uji

- Vitest menguji transisi, batas waktu, validasi, parser dan DTO. Integrasi memakai PostgreSQL sungguhan sementara, role runtime nonpemilik, pool lintas akun dan transaksi rollback.
- Playwright menjalankan T01–T18 sesuai modul aktif. N01, N03, N08 meliputi performa, keyboard dan perangkat nyata. N02 dan N06 memerlukan staging. N04 dan N07 menguji isolasi dan gangguan layanan. N05 mengikuti [runbook](OPERATIONS.md).
- Simpan hasil berupa commit, lingkungan, tanggal, fixture, expected, actual, bukti tersanitasi, status dan pemilik tindak lanjut. Pisahkan skipped dari passed.
- Pilot P5 memerlukan semua kasus aktif lulus, tidak ada bug kritis terbuka, restore terukur dan persetujuan kampus. Kegagalan akses lintas akun menghentikan pilot. Fitur AI boleh tetap dimatikan jika T13 gagal.
