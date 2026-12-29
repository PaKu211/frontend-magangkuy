# Design system Magangkuy

Versi 2 · Portal mahasiswa ITTS · [Token CSS](docs/tokens.css) menjadi sumber nilai visual. Bahasa antarmuka Indonesia, ringkas dan tenang. Identitas visual menggabungkan biru teknologi, navy dan aksen toska berdasarkan situs publik Institut Teknologi Tangerang Selatan. Nilai token adalah adaptasi Magangkuy, bukan klaim pedoman merek resmi kampus.

## Prinsip interaksi

Penerbitan kampus: `/publikasi` memakai formulir satu kolom dengan label eksplisit, state memuat/gagal/sukses, ringkasan galat yang menerima fokus, dan tombol publikasi yang menjelaskan visibilitas publik. `/pengumuman` menampilkan institusi, waktu WIB dan teks biasa. Peran yang tidak berhak mendapat penjelasan tanpa formulir. Komponen mengikuti token yang ada dan lebar 320–1440 px.

`/portal` memakai judul, penjelasan dan kartu tindakan berbeda untuk tiga peran. Navigasi publik tetap tersedia; menu istimewa hanya tampil bila role dan membership cocok. Status belum ditetapkan, membership tidak aktif, layanan gagal dan sesi berubah ditampilkan eksplisit dengan tindakan masuk/muat ulang. Tidak ada pilihan “masuk sebagai admin” yang dapat menaikkan hak pengguna.

1. Tampilkan tindakan terdekat. Beranda mendahulukan jadwal hari ini sebelum statistik.
2. Nyatakan sumber. Pisahkan “Dicatat sendiri”, “Diperbarui mitra” dan “Mitra kampus” karena ketiganya menjawab pertanyaan berbeda.
3. Tampilkan ketidakpastian. Tanpa nominal berarti “Belum disebutkan”. Gunakan “Tanpa uang saku” hanya jika dikonfirmasi.
4. Satu aksi primer per kelompok. Selalu jelaskan kapan data akan dibagikan. Jangan memakai label “Kirim” untuk simpan pribadi.

## Fondasi visual

| Peran | Token mk | Aturan |
|---|---|---|
| Judul dan teks | ink, muted | Teks utama dan penjelas pada surface atau canvas |
| Aksi utama | brand, hover, pressed | Teks putih, ikon mengikuti teks. Link dalam paragraf bergaris bawah |
| Sorotan | accent, tint | Teks ink. Toska pucat untuk penekanan terbatas, biru pucat untuk navigasi aktif |
| Permukaan | canvas, surface, divider | Latar pucat, kartu putih, pemisah dekoratif |
| Kontrol | control, focus | Batas input fungsional, outline fokus 3 px offset 3 px dengan lapisan putih di atas warna kuat |
| Status | info, warning, success, danger | Teks dan ikon berlabel di atas putih, warna tidak berdiri sendiri |

Plus Jakarta Sans Variable dengan fallback sistem, subset Latin WOFF2 lokal jika lisensi tersedia, font-display swap. Hindari unduhan banyak bobot. Pakai angka tabular untuk statistik.

| Gaya | Ukuran / tinggi baris px | Bobot |
|---|---|---|
| H1 | 28/36 mobile, 36/44 desktop | 750 |
| H2 | 24/32 | 700 |
| H3 | 18/26 | 700 |
| Isi dan input | 16/24 | 400–500 |
| Tombol | 16/24 | 650 |
| Label dan metadata | 14/20 | 500–600 |

Gunakan rem untuk teks. Spasi 4 untuk ikon rapat, 8 untuk label, 12 antarbidang terkait, 16 padding kartu, 24 antarkelompok, 32–64 antarbagian. Radius 10 kontrol, 16 kartu, 24 dialog. Bayangan hanya untuk lapisan mengambang. Ilustrasi perjalanan dan pegunungan dipakai pada login atau keadaan kosong. Beri alt kosong bila dekoratif.

## Grid dan navigasi

| Viewport | Grid dan margin | Perilaku |
|---|---|---|
| 320–767 | 4 kolom, margin 16, gutter 12 | Satu kolom, navigasi bawah, filter dalam sheet, detail layar penuh |
| 768–1023 | 8 kolom, margin 24, gutter 16 | Dua kolom jika lebar kartu ≥300, filter dalam dialog |
| ≥1024 | 12 kolom, max 1200, margin minimal 32, gutter 24 | Header horizontal, filter 3 kolom dan hasil 9 kolom atau daftar 5 dan detail 7 |

Urutan tetap Beranda, Jelajah, Tersimpan, Lamaran, Profil. Pengunjung mulai di Jelajah. Mobile 320 px memakai label pendek “Simpan” untuk tab Tersimpan bila perlu dengan nama aksesibel lengkap. Jika teks membesar, navigasi boleh membungkus atau pindah ke menu. Sediakan ruang safe area dan padding bawah sebesar navigasi. Tombol lengket tidak boleh menutupi fokus atau error. Portal mitra dan admin memiliki navigasi tersendiri dengan penanda organisasi aktif.

## Anatomi layar

| Rute target | Hierarki dan interaksi |
|---|---|
| /masuk | Identitas Magangkuy/ITTS, satu pesan utama, opsi Clerk, bantuan dan kembali ke Jelajah. Desktop dua kolom: ilustrasi/nilai produk kiri, form kanan maksimal 440 px. Mobile menyederhanakan intro lalu mendahulukan form. Nyatakan bahwa ini akun uji dan fitur personal belum aktif |
| /beranda | Tugas terlambat dan hari ini, Tambah lamaran, tujuh hari mendatang, ringkasan. Tanpa data ajak Jelajahi lowongan atau Catat lamaran |
| /jelajah | Kolom cari, filter aktif dan hapus semua, jumlah hasil, urutkan, kartu. Simpan parameter di URL kecuali data privat |
| /lowongan/:id | Posisi, organisasi, verifikasi, tenggat, mode, kompensasi, tugas, persyaratan, sumber, tanggal periksa, laporkan. CTA mengikuti channel |
| /tersimpan | Urutkan tenggat terdekat, kelompok kedaluwarsa, lepaskan dengan urungkan. Tampilkan dampak pada pengingat |
| /lamaran | Tab aktif dan arsip, pengalih tampilan Daftar atau Papan tahap (Kanban 6 kolom), filter tahap/sumber, tambah eksternal, serta modal Cadangan (ekspor CSV/JSON dan impor JSON tervalidasi) |
| /lamaran/baru | Posisi dan perusahaan, sumber, sudah melamar, tanggal bersyarat, tenggat, sampul default atau foto kustom opsional (`https://` atau lokal ≤ 400 KB), catatan. Impor teks berada di panel opsional |
| /lamaran/:id | Status dan asal, tindakan berikut, timeline, lampiran, catatan privat, arsip. Bedakan tarik dan arsip |
| /ajukan/:id | Tinjau penerima dan versi PDF, persetujuan tidak tercentang, Kirim lamaran, bukti dengan nomor dan lihat riwayat |
| /dokumen | M10 simulasi menempatkan Dokumen di menu kelima selama Profil ditunda. Kategori di kiri pada desktop atau kisi dua kolom di ponsel. Riwayat versi menampilkan badge `v{n}`, `Terbaru`, pemakaian di lamaran, serta modal Pratinjau PDF (ringkasan dokumen atau iframe PDF asli) |
| /profil | Identitas, dokumen, pengingat, privasi, ekspor, keluar. Pisahkan penghapusan akun |
| /mitra | Pilih organisasi, draf posisi, status moderasi, kandidat yang ditugaskan, perubahan tahap dengan ringkasan |
| /kampus | Antrean verifikasi, laporan, keputusan dengan alasan, ringkasan agregat dan jejak audit sesuai izin |

## Pustaka komponen

| Komponen | Variasi dan kontrak |
|---|---|
| Button / IconButton | Primary, secondary, ghost, destructive. Tinggi target ≥44 px. Ikon Lucide 20 px. Label aksesibel eksplisit, pertahankan lebar saat sibuk, cegah klik ganda |
| Field / Select / DateTime | Label tetap terlihat, contoh terpisah, format tanggal dan zona, error terhubung aria-describedby. Fokus kesalahan pertama saat submit |
| ListingCard | Link judul, perusahaan, lokasi/mode, uang saku, tenggat absolut dan relatif, tombol bookmark terpisah dengan aria-pressed. Hindari tombol bersarang |
| FilterSheet | Checkbox multi, jumlah hasil, reset, Terapkan. Escape membatalkan perubahan sementara dan mengembalikan fokus |
| StageBadge | preparing Persiapan, submitted Dilamar, screening Seleksi, test Tes, interview Wawancara, offered Penawaran, accepted Diterima, declined Penawaran ditolak mahasiswa, rejected Tidak lolos, withdrawn Ditarik |
| Timeline | Daftar kronologis, waktu lokal dan sumber. Status sekarang memiliki aria-current. Perubahan diumumkan melalui live region sopan |
| FilePicker | Tombol pilih berkas selalu tersedia. Nama, ukuran, versi, antrean, memindai, siap, gagal, ganti. Format PDF maksimal 5 MiB |
| PreviewImport | Tampilkan kutipan bukti di samping nilai, sorot bidang ambigu dengan teks. Edit dan Simpan pribadi. Jangan menampilkan HTML dari sumber |
| Dialog / Toast | Dialog punya judul, deskripsi, trap fokus dan pemulihan fokus. Aksi berisiko fokus awal Batal. Toast tidak menjadi satu-satunya tempat error |
| DataTable | Header semantik dan tombol sortir. Mobile pindah ke kartu dengan label. Semua perpindahan Kanban kelak tersedia melalui menu keyboard |

## Keadaan dan naskah

- Loading menampilkan skeleton sesuai tinggi konten, aria-busy dan status teks. Hindari kilatan saat data cepat.
- Kosong pertama “Belum ada lamaran. Catat posisi yang kamu incar.” Hasil filter kosong “Tidak ada yang cocok. Hapus filter untuk melihat semua lowongan.”
- Koneksi terputus “Perubahan belum tersimpan. Coba lagi.” Pertahankan input dalam memori sesi aktif. Jangan menyimpan CV atau isi catatan ke localStorage.
- Konflik “Status berubah sejak halaman ini dibuka. Lihat pembaruan sebelum melanjutkan.” Tampilkan data terbaru dan beri pilihan mencoba kembali.
- Kuota AI “Impor otomatis sedang tidak tersedia. Kamu tetap bisa mengisi formulir.” Timeout kirim internal tampilkan “Memeriksa status pengiriman” dan gunakan key semula.
- Akses hilang “Halaman ini tidak tersedia untuk akunmu.” Jangan menyebut identitas pemilik lain.

## Serah terima desain

### Referensi MagangHub · 24 Desember 2026

[MagangHub Kemnaker](https://maganghub.kemnaker.go.id/) ditinjau untuk hierarki pencarian, tahapan pendaftaran dan FAQ. `/panduan` menggunakan hero dua kolom pada desktop, kartu langkah bernomor, perbedaan ruang contoh/akun dan FAQ native yang mendukung keyboard. Tipografi dan naskah mengikuti identitas Magangkuy. Tidak menyalin logo, foto, angka layanan atau janji program pemerintah.

### Identitas ITTS

[Situs publik ITTS](https://www.itts.ac.id/) ditinjau sebagai arah identitas awal; pada 24 Desember 2026 palet diperbarui ke kombinasi biru laut–teal di [token CSS](docs/tokens.css): utama `--mk-brand` (`#105d77`), hover `--mk-hover` (`#003f64`), tekan/navy `--mk-pressed` (`#023263`), teal `--mk-teal` (`#019a9f`), aksen `--mk-accent` (`#d8ffff`), tint `--mk-tint` (`#ebf9fa`), dan kanvas `--mk-canvas` (`#f3f9fa`). Teks utama memakai `--mk-ink` (`#0a223c`) dan sekunder `--mk-muted` (`#456074`). Seluruh pasangan warna teks di atas permukaan tetap menjaga rasio kontras ≥4,5:1 dan kontrol ≥3:1.

Pita identitas menampilkan ITTS dan nama lengkap Institut Teknologi Tangerang Selatan, disertai akses Panduan magang. Ilustrasi perjalanan memakai palet biru laut–teal yang serasi. Penyebutan kampus adalah konteks produk yang diminta pemilik, bukan pengesahan adopsi institusi. Logo resmi tidak digambar ulang; aset resmi dan pedoman penggunaan dapat ditambahkan setelah disediakan kampus.

Profil di `/ruang-kerja` menempatkan formulir di kiri dan status layanan di kanan; layar kecil menjadi satu kolom. Konflik memperlihatkan versi terbaru di samping isian yang dipertahankan. Ketersediaan dokumen/lamaran dinyatakan per modul, tanpa menjadikan gangguan opsional sebagai kegagalan seluruh profil. Bukti responsif ada dalam `docs/screens/guide-390.png`, `guide-1440.png`, `profile-390.png` dan `profile-1440.png`.

Halaman `/masuk` menggunakan susunan dua kolom di desktop dan satu kolom pada ponsel, palet token ITTS yang sama, serta teks terjemahan Clerk yang eksplisit agar judul tidak kembali ke bahasa Inggris. Jangan menyamarkan footer/atribusi penyedia autentikasi. Jangan menampilkan janji penyimpanan personal selama flag dan koneksi backend masih tertutup.

Figma disarankan memiliki halaman Foundations, Components, Student, Partner, Campus, Prototype dan Archive. Samakan nama variabel dengan token, definisikan properti state, size dan tone. Uji 320, 390, 768, 1024, 1440 px, nama perusahaan panjang, zoom 200%, keyboard, pembaca layar dan reduced motion. Target rasio kontras teks normal 4,5:1 dan indikator fungsional 3:1. Simpan bukti tangkapan layar sintetis dalam PR untuk perubahan UI. Periksa [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Katalog dan akun pribadi

Katalog publik memakai foto mahasiswa, biru tua dan aksen toska. Pada ponsel, judul dan pencarian tetap berada di atas foto dengan latar gelap. Kartu menempatkan nama perusahaan sejajar tombol simpan, judul di baris terpisah, dan aksi perbandingan di bawah. Filter sistem kerja dapat diatur ulang tanpa menghapus pencarian. Masuk dengan email atau nama pengguna dan kata sandi. Passkey tersedia di Cara masuk lainnya. [Desktop](docs/screens/public-catalog-1440.png) · [Ponsel](docs/screens/public-catalog-320.png)

### Bantuan masuk

Formulir Lupa kata sandi meminta email saja dan menampilkan konfirmasi yang sama untuk setiap alamat valid. Formulir reset meminta sandi baru dua kali. Menu Akun menunjukkan status verifikasi dan tindakan untuk meminta tautan. Pertahankan fokus keyboard dan gunakan pesan status yang dapat dibaca pembaca layar.

## Asisten magang di detail posisi

Satu panel menempatkan nama sponsor di dekat judul. Tombol tugas menggunakan aria-pressed dan dapat dipilih dengan keyboard. Memilih tugas tidak memanggil penyedia sampai tombol tindakan ditekan. Pada ponsel, dua kolom memisahkan pilihan dari hasil. Teks panjang membungkus. Tautan perekrut tetap tersedia saat layanan gagal. Lihat [ponsel](docs/screens/keenable-320.png) dan [desktop](docs/screens/keenable-1440.png).

## Simulasi surat mahasiswa

Pita lingkungan uji membedakan katalog pengujian dari produksi. Simulasi memakai dua tampilan satu percakapan fiktif. Pesan tidak dapat dikirim ke luar. [Ponsel](docs/screens/pilot-mail-320.png) · [Desktop](docs/screens/pilot-mail-1024.png).

## Email magang

[Panel akun](docs/screens/alias-320.png) memisahkan alamat yang sudah dialokasikan dari alamat aktif. Pengguna dapat menyalin atau menjeda setelah aktif. Kode Gmail dapat diketik dengan papan ketik angka. Status perubahan diumumkan melalui role status.
