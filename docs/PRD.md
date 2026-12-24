# PRD · Portal magang mahasiswa

## Keputusan produk

Mahasiswa ITTS dapat menemukan peluang, menyimpan informasi yang tercecer, mencatat lamaran dari sumber apa pun, dan mengetahui tindakan terdekat dari ponsel. Fokus penggunaan pertama adalah satu mahasiswa yang belum memiliki perusahaan mitra. Kampus merupakan calon pengguna institusional. Semua kebijakan akademik masih memerlukan konfirmasi.

Materi FrontendLab M2–M4 merangkum survei kecil (16 responden) dan empat wawancara. Sebanyak 11 dari 16 menggunakan ponsel untuk mencari magang dan 10 dari 16 memberi nilai 4–5 pada kebutuhan pelacakan/pengingat. Informasi tersebar dan detail kurang lengkap muncul sebagai kendala. Angka merupakan konteks eksploratif dari ringkasan proyek. Jangan menyimpulkan adopsi kampus, efektivitas AI atau kesediaan membayar dari sampel ini.

| Pengguna | Pekerjaan yang ingin diselesaikan | Bukti keberhasilan |
|---|---|---|
| Mahasiswa yang baru mencari | Menilai kesesuaian waktu, lokasi, biaya dan syarat | Dapat menyimpan dua pilihan dan menemukan kembali sumber |
| Mahasiswa dengan banyak lamaran | Mengingat langkah berikut dan versi CV | Dapat membedakan tenggat daftar dan jadwal tes |
| Perekrut mitra | Memproses kandidat untuk posisi yang ditugaskan | Dapat memperbarui hasil dengan jejak waktu |
| Pengelola kampus | Menilai sumber, merespons laporan dan mengukur pemakaian | Dapat menghentikan publikasi tanpa membuka catatan pribadi |

Keputusan 24 Desember 2026: pengelola kampus juga menerbitkan pengumuman publik dan lowongan titipan mitra. Mitra cukup dicatat sebagai organisasi yang diverifikasi admin; akun perusahaan bukan prasyarat publikasi. Pendaftaran lowongan titipan menggunakan tautan HTTPS milik mitra, bukan pengiriman CV internal. Akun perusahaan diperlukan hanya untuk alur perekrut yang memang menggunakan Magangkuy.

## Skenario acuan

Senin, mahasiswa menerima pesan tentang magang frontend tanpa uang saku yang disebutkan. Ia memasukkan posisi dan perusahaan, menambahkan tanggal jika diketahui, lalu menyimpan secara pribadi. Informasi uang saku tampil “Belum disebutkan”. Jumat ia membuka situs perusahaan. Hanya setelah ia menekan “Saya sudah melamar” sistem mencatat waktu pengiriman menurut mahasiswa. Pengingat daftar berhenti. Ia menambah jadwal tes, lalu melihatnya di Beranda. Perusahaan tidak menerima apa pun dari pencatatan ini.

Pada jalur internal, mahasiswa memilih posisi terverifikasi, membaca data yang akan dibagikan, memilih versi CV, menyetujui pengiriman, dan menerima nomor lamaran. Perekrut yang ditugaskan melihat salinan data yang dibagikan. Ketika mahasiswa mengganti CV, versi lama tetap terkait dengan lamaran sampai masa retensinya berakhir. Undangan wawancara masuk ke riwayat resmi dan notifikasi. Catatan persiapan mahasiswa tetap privat.

## Ruang lingkup dan urutan

| ID | Hasil | Cakupan | Syarat keluar |
|---|---|---|---|
| P1 | Akses dan pencarian | Publikasi terkurasi, detail standar, cari, filter, bookmark, profil minimal | Pengunjung bisa membaca dan kembali ke posisi setelah login |
| P2 | Pelacakan mandiri | Tambah manual, riwayat, catatan, arsip, ekspor, Beranda, pengingat dalam aplikasi | Alur Senin–Jumat lulus tanpa AI dan mitra |
| P3 | Persiapan | Dokumen privat, versi, impor teks opsional, pengingat terjadwal | Kegagalan provider tidak menghambat P2 |
| P4 | Pengajuan internal | Verifikasi organisasi, moderasi, persetujuan, status resmi, laporan | Dua organisasi uji terisolasi dan dapat menangani penarikan |
| P5 | Pilot | Dukungan, pemulihan, aksesibilitas, evaluasi, kendali biaya | Pemilik operasional dan kampus menyetujui lingkup nyata |

Rilis personal mencakup P1–P2 dengan sumber publik terkurasi dan data uji. P3 dapat diluncurkan bertahap. Pengiriman internal hanya dibuka setelah kesiapan P4. Kandidat pascapilot termasuk perbandingan lowongan, tampilan Kanban alternatif, impor poster, berbagi dari ponsel, kalender, PWA, kontribusi komunitas, logbook dan penilaian. Konversi SKS, persetujuan dosen, SSO, peringkat pelamar otomatis dan akses multi-kampus tidak termasuk rilis awal. AI tidak boleh mengambil keputusan seleksi.

## Aturan nilai dan kepercayaan

- “Tersimpan” berarti minat. “Dilamar” memerlukan tindakan eksplisit atau transaksi pengiriman internal yang berhasil. Membuka tautan eksternal tidak mengubah status.
- Simpan sumber, tanggal pemeriksaan dan status verifikasi secara terpisah. Terverifikasi tidak menjamin penerimaan, keamanan mutlak atau konversi SKS.
- Listing publik awal dimasukkan kurator berdasar sumber yang boleh dibagikan. Tampilkan tautan asal. Jika sumber hilang, tandai perlu pemeriksaan dan hentikan pendaftaran internal terkait sampai jelas.
- Saat tenggat lewat, pertahankan riwayat dan akses ke bukti pengiriman. Jangan mengubah lamaran menjadi ditolak hanya karena tidak ada kabar.
- Pengguna boleh hanya memakai tracker. Kolom kampus dan NIM tidak wajib untuk pencatatan pribadi.

## Pengukuran pilot

Target berikut merupakan hipotesis. Uji awal dengan 5–8 peserta lintas perangkat memakai data fiktif. Setelah perbaikan, usulkan pilot sukarela empat minggu. Laporkan pembilang dan penyebut, termasuk kegagalan dan peserta yang berhenti.

| Indikator | Definisi | Target awal |
|---|---|---|
| Aktivasi | Akun baru yang menyimpan peluang dalam 7 hari / akun baru dengan observasi penuh | ≥70% |
| Pelacakan | Akun baru dengan satu lamaran tercatat dalam 7 hari / kohort yang sama | ≥50% |
| Kecepatan input | Median waktu buka formulir sampai simpan manual berhasil, laporkan pembatalan terpisah | <60 detik |
| Keberhasilan tugas | Pencarian, simpan, catat, jadwalkan dan temukan riwayat tanpa bantuan / percobaan | ≥90% |
| Kepuasan | Rata-rata SUS setelah tugas, tampilkan jumlah jawaban lengkap | ≥80/100 |
| Kembali menggunakan | Pengguna aktif minggu pertama yang memperbarui pelacakan pada minggu kedua | Ukur baseline |

Catat peristiwa search_completed, saved, form_started, application_recorded, reminder_set dan status_updated dengan ID pseudonim, versi, waktu, kategori sumber dan hasil. Jangan kirim kata kunci, tautan, nama, isi catatan atau dokumen ke analitik. Pisahkan akun demo. Ukur pilot setelah persetujuan dan tentukan masa simpan bersama kampus.

## Keputusan yang menunggu validasi

Pemilik produk menguji prioritas navigasi dan istilah status. Pengelola kampus menentukan bukti kemitraan, hak moderator, penanggung jawab laporan, lokasi dan masa simpan data. Mitra mengonfirmasi siapa boleh membuka CV dan kapan akses berakhir. Jika belum ada jawaban, jalankan hanya jalur personal dengan data sintetis untuk pengujian.
