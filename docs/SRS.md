# SRS · Kontrak perilaku v1

Berlaku untuk aplikasi web berbahasa Indonesia. Setiap baris wajib saat modul terkait diaktifkan. ID stabil menghubungkan hasil produk, pengujian dan perubahan kode. Lihat [API](API.md) untuk transport dan [database](DATABASE.md) untuk integritas.

## Kebutuhan fungsional

| ID | Pemicu dan prasyarat | Hasil yang dapat diperiksa | Kegagalan dan batas |
|---|---|---|---|
| F01-P | Pengguna katalog publik memilih Masuk | Nama pengguna atau email dengan kata sandi maupun passkey memulihkan simpanan, lamaran, catatan dan pengingat pribadi. Perangkat baru dapat ditautkan dengan kode sekali pakai. Verifikasi email dengan sandi saat ini mengaktifkan pemulihan. Reset sandi mencabut semua sesi | Tamu terpisah, data pengguna lain dan penimpaan revisi lama ditolak. Tanpa hak akademik |
| F01 | Pengunjung menekan Simpan, sesi Clerk valid setelah login | Satu identitas internal per issuer dan sub, kembali ke jalur lokal asal, satu bookmark | Batal login mempertahankan detail, tujuan lintas origin ditolak |
| F02 | Mahasiswa membuka Profil | Dapat mengubah nama tampilan, prodi opsional, zona IANA dan preferensi | Perubahan peran, status verifikasi dan pemilik dari formulir ditolak |
| F03 | Pengunjung mencari posisi atau perusahaan | Cari tanpa membedakan kapital, filter lokasi, mode, durasi, kompensasi dan mitra. AND antarjenis, OR dalam jenis. Urutan terbaru lalu ID | Hasil kosong menawarkan reset. Listing privat dan draf tidak muncul |
| F04 | Pengguna membuka detail | Posisi, organisasi, tugas, syarat, fasilitas, mode, lokasi, durasi, nominal dan periode, tenggat, sumber, verifikasi, kanal daftar | Nilai tidak diketahui ditandai. Kedaluwarsa menonaktifkan daftar, tautan tidak aman tidak aktif |
| F05 | Akun menyimpan atau melepas bookmark | Operasi berulang memberi keadaan sama. Filter dan posisi gulir pulih saat kembali | Kegagalan jaringan membatalkan optimisme UI dan menawarkan ulang |
| F06 | Pemilik menambah peluang eksternal | Wajib posisi dan perusahaan. Pilih persiapan atau sudah dilamar, tanggal kirim wajib untuk yang kedua. Tautan, tenggat, catatan opsional | Duplikat potensial meminta konfirmasi. Tidak pernah membuat publikasi atau mengirim ke mitra |
| F07 | Pengguna memperbarui tahap | Riwayat lama tetap, tampilkan sumber, aktor peran dan waktu. Perubahan versi atomik | Versi usang menghasilkan konflik, tampilkan data baru tanpa membuang input |
| F08 | Mahasiswa membuka Beranda | Hitung bookmark, lamaran terkirim dan aktif secara terpisah. Urutkan terlambat, hari ini, tujuh hari ke depan | Arsip tersembunyi secara default. Tanpa data tampilkan dua tindakan awal |
| F09 | Pemilik membuat catatan, mengarsipkan atau memulihkan | Catatan teks privat maksimal 4.000 karakter, arsip dapat dipulihkan | Arsip tidak menarik lamaran dan tidak mengubah status resmi |
| F10 | Pengingat aktif mencapai waktu | Satu notifikasi per kejadian dan kanal. Ingatkan lagi menandai pesan dibaca hanya saat jadwal baru tersimpan. Ekspor kalender hanya memuat jadwal mendatang yang dipilih. Pengingat daftar dibatalkan saat terkirim atau ditutup | Jadwal lampau ditolak. Penjadwalan ulang membatalkan kejadian lama. Tanpa email tetap tersedia di aplikasi |
| F11 | Pemilik mengekspor atau meminta penghapusan | CSV lamaran dan JSON pribadi dihasilkan setelah autentikasi ulang. Penghapusan menampilkan dampak dan tanda terima | Ekspor mengecualikan data pihak lain. Kewajiban retensi diperiksa sebelum pemusnahan |
| F12 | Mahasiswa mengunggah PDF | Maksimal 5 MiB per versi. Verifikasi isi, karantina, pemindaian, status siap. Versi baru tidak mengubah lampiran lama | Gagal pindai tetap tertutup. Akses objek berdasarkan hak dan masa berlaku |
| F13 | Pengguna menempel teks publik hingga 8.000 karakter | Tinjau dan koreksi per bidang sebelum menyimpan sebagai eksternal. Nilai tak diketahui null | Kuota, timeout atau struktur salah kembali ke input manual. Tidak ada simpan otomatis |
| F14 | Mitra terverifikasi membuat lowongan | Draf → diajukan → diterbitkan moderator atau dikembalikan dengan alasan. Perubahan isi material perlu tinjauan ulang | Perusahaan tidak dapat memverifikasi diri. Penangguhan menghentikan pengajuan baru |
| F15 | Mahasiswa mengonfirmasi pengajuan internal | Tampilkan penerima, data, versi berkas, kebijakan dan persetujuan. Transaksi tunggal menghasilkan nomor, status dan notifikasi | Tanpa persetujuan, dokumen belum siap, lewat tenggat atau duplikat tidak menghasilkan kiriman baru |
| F16 | Perekrut yang ditugaskan memperbarui tahap | Hanya kandidat posisi terkait. Pemohon melihat riwayat resmi. Mahasiswa dapat menarik selama aktif | Cabut penugasan menghentikan akses baru. Catatan pribadi tidak termasuk respons |
| F17 | Pengguna melaporkan lowongan | Kategori, keterangan, tanda terima, antrean moderator institusi dan keputusan tercatat | Batasi pengiriman berulang. Identitas pelapor tidak diberikan kepada mitra |
| F18 | Admin mengatur keanggotaan atau verifikasi | MFA, cakupan organisasi, alasan dan audit diwajibkan. Laporan kampus agregat | Tolak eskalasi diri, ekspor massal CV dan agregat kelompok di bawah 5 orang |

### Perluasan F14 dan F18 · penerbitan kampus

F01/F02: `/portal` menampilkan navigasi siswa, admin kampus atau perusahaan berdasarkan klaim sesi terverifikasi dan membership aktif dari API. Peran belum ditetapkan atau membership administratif tidak tersedia tidak memperoleh menu istimewa. Pergantian sesi mengosongkan hasil dan meminta pemuatan ulang. Perbedaan menu tidak menggantikan otorisasi server. F14/F16/F18: admin dan perekrut wajib memverifikasi faktor kedua kurang dari 10 menit sebelum mengakses fungsi organisasi, termasuk daftar kandidat dan draf.

- Admin kampus dengan klaim `campus_admin`, keanggotaan database aktif dan faktor kedua terverifikasi kurang dari 10 menit boleh mendaftarkan mitra tanpa akun, menerbitkan pengumuman publik, dan menerbitkan lowongan kanal `redirect`.
- Lowongan titipan wajib mitra terverifikasi pada kampus yang sama, deskripsi, syarat, kota, mode, tautan HTTPS tanpa kredensial dan tenggat mendatang. Admin yang menjadi anggota aktif perusahaan terkait tidak boleh menerbitkan untuk perusahaan tersebut. Alur moderasi mandiri mitra tetap mengikuti F14.
- Pengumuman berupa judul dan teks biasa; identitas penulis serta alasan audit tidak masuk respons publik. Publikasi dan audit atomik; pengulangan dengan kunci sama tidak membuat duplikat. Kunci sama dengan isian berbeda ditolak.
- Peran aplikasi Clerk adalah `student`, `campus_admin`, dan `company`. Klaim tidak membuat keanggotaan atau penugasan otomatis. Sumber metadata, pemetaan peran database dan prosedur aktivasi ada di [panduan peran](CLERK-ROLES.md).

## Mesin status lamaran

Bookmark terpisah. Arsip memakai archived_at. Kode API berikut digunakan juga dalam riwayat.

| Dari | Tujuan biasa | Pelaku |
|---|---|---|
| Baru | preparing atau submitted | Pemilik eksternal, layanan pengiriman internal hanya submitted |
| preparing | submitted | Pemilik eksternal |
| submitted | screening, test, interview, offered, rejected, withdrawn | Sesuai sumber |
| screening | test, interview, offered, rejected, withdrawn | Sesuai sumber |
| test | interview, offered, rejected, withdrawn | Sesuai sumber |
| interview | test, offered, rejected, withdrawn | Sesuai sumber |
| offered | accepted, declined, withdrawn | Mahasiswa pemilik |
| accepted, rejected, withdrawn, declined | Tidak ada transisi biasa | Terminal |

Untuk eksternal, pemilik mencatat semua tahap. Untuk internal, perekrut mengelola seleksi dan mahasiswa sendiri melakukan withdrawn. Perubahan pada status terminal membutuhkan prosedur koreksi beralasan dan peristiwa tambahan. Sampai prosedur disahkan, tolak perubahan terminal. Hasil penawaran tidak mengesahkan kredit akademik.

## Waktu dan input

- Simpan instan UTC dan zona IANA asal. Tampilkan zona pada konfirmasi. Default Asia/Jakarta. Tenggat tanggal tanpa jam berakhir tepat sebelum 00.00 hari berikutnya di zona sumber. Simpan batas eksklusif. Pada now ≥ closes_at, pendaftaran ditutup. Jika tidak ada tanggal, jangan membuat pengingat asumsi.
- Judul dan organisasi 1–160 karakter setelah trim, nominal rupiah integer nonnegatif, minimum ≤ maksimum, durasi positif. Bedakan unpaid, paid dan unknown. Tautan HTTPS tanpa kredensial. Teks bebas diperlakukan sebagai teks biasa.
- Validasi server menentukan hasil. Saat sesi habis, hentikan mutasi, tawarkan masuk kembali dan konfirmasi ulang tindakan sensitif. Kosongkan cache privat ketika akun berubah.

## Kebutuhan nonfungsional

| ID | Target penerimaan | Cara ukur |
|---|---|---|
| N01 | LCP ≤2,5 dtk, INP ≤200 ms, CLS ≤0,1 pada p75 mobile. JS awal publik ≤150 KiB gzip | Data lapangan bila tersedia, pisahkan hasil lab lima kali build produksi |
| N02 | p95 baca sederhana ≤500 ms, 5xx <1% | Staging, 10.000 posisi, 50 klien aktif 15 menit, ukur dari wilayah pilot termasuk cold start |
| N03 | WCAG 2.2 AA sebagai sasaran, 320 px sampai desktop | Keyboard, pembaca layar, zoom 200%, audit kontras dan tes otomatis |
| N04 | Tidak ada akses lintas pemilik atau institusi. Tidak ada temuan kritis terbuka | Tes objek negatif melalui API dan role database, tinjauan manual |
| N05 | Sasaran pilot RPO 24 jam, RTO 4 jam untuk database dan berkas | Simulasi restore terisolasi sebelum pilot dan per kuartal |
| N06 | Notifikasi dalam aplikasi muncul ≤5 menit setelah jadwal pada ≥99% kejadian uji | Bandingkan due_at dengan created_at termasuk retry dan perubahan zona |
| N07 | Jalur manual tersedia saat AI/email mati. Duplikasi pengiriman internal nol | Matikan adapter dan ulang permintaan paralel |
| N08 | Chromium, Firefox, WebKit stabil serta Android kelas bawah | Jalankan skenario inti pada matriks perangkat, catat versi aktual |

Target ini belum diukur. Pengecualian harus memuat dampak, penanggung jawab dan tanggal uji ulang.
