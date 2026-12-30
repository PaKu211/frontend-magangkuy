# Magangkuy

**Cari tempat magang, pahami persyaratannya, lalu pantau lamaranmu.**

[**Jelajahi lowongan**](https://magangkuy.xyz/jelajah) · [Simpanan](https://magangkuy.xyz/tersimpan) · [Lamaran saya](https://magangkuy.xyz/lamaran) · [Panduan pengelola](docs/PUBLIC-OPERATIONS.md)

![Katalog magang Indonesia di Magangkuy](docs/screens/public-catalog-1440.png)

Pilih bidang, perusahaan, atau kota. Bandingkan hingga tiga posisi, baca sumber perekrut, lalu catat tahap seleksi dan jadwal tindak lanjut. Kamu bisa mencoba katalog sebagai tamu. Masuk untuk membuka kembali catatanmu di perangkat lain.

[Asisten magang](#asisten-magang) · [Akun pribadi](#akun-pribadi) · [Menjalankan aplikasi publik](#rilis-publik-cloudflare) · [Edisi akademik](#edisi-akademik-dan-akun-pengujian-terpisah) · [Roadmap](docs/ROADMAP.md)

## Mulai mengembangkan

Baca [panduan setup dan status layanan](docs/SETUP.md) untuk memilih lingkungan, menyiapkan database lokal dan memahami hasil pengujian. Jalankan `pnpm check:services` untuk melihat layanan online yang merespons.

## Pilah simpanan sebelum melamar

Di [Tersimpan](https://magangkuy.xyz/tersimpan), pilih **Belum dicatat** untuk melihat posisi yang belum punya catatan di Lamaran. **Sudah dicatat** mencakup tahap Persiapan sampai tahap akhir, termasuk catatan yang diarsipkan. Mencatat persiapan tidak mengirim lamaran ke perusahaan.

Angka tiap kelompok menghitung simpanan yang tersedia di katalog sebelum pencarian dan filter lainnya. Buka detail lalu kembali untuk melanjutkan dari kelompok yang sama. **Reset semua** menghapus filter. Jika ada simpanan yang belum ditemukan, pilih **Periksa lagi** untuk memuat ulang katalog. Simpanan itu tetap tercatat.

## Atur pengingat lanjutan

[Contoh Ingatkan lagi](docs/screens/remind-again-320.png) · [Contoh ekspor kalender](docs/screens/calendar-export-320.png)

Jika belum sempat menindaklanjuti notifikasi, pilih **Ingatkan lagi** pada pesan yang belum dibaca. Posisi dan jenis pengingat tetap sama. Pilih 15 menit lagi, 1 jam lagi, besok atau isi waktu lain dalam WIB. Setelah jadwal baru tersimpan, pesan lama ditandai dibaca. Jika dibatalkan, pesan tetap belum dibaca.

## Bawa jadwal ke kalender

Di **Notifikasi → Terjadwal**, pilih **Ekspor ke kalender**. Centang satu atau beberapa pengingat mendatang, lalu pilih **Unduh .ics**. Buka atau impor file di aplikasi kalender. Waktu mengikuti jadwal yang kamu masukkan dalam WIB dan ditampilkan sesuai zona waktu kalender.

Nama posisi dan perusahaan hanya disertakan jika kamu mencentang opsinya. Catatan pribadi tetap di Magangkuy. File ini berisi salinan jadwal. Jika kamu mengubah atau membatalkan pengingat, sesuaikan juga acara di kalender. Periksa pengaturan alarm setelah impor karena dukungannya berbeda antar aplikasi.

## Asisten magang

**Didukung oleh [Keenable](https://keenable.ai/), sponsor teknologi pencarian dan AI Magangkuy.** Dukungan yang dilaporkan tim bernilai **US$400**, setara dengan **100.000 kredit per bulan**. Saldo, tarif, masa berlaku, dan penggunaan aktual mengikuti [dasbor organisasi](https://app.keenable.ai/console/billing). Nilai sponsor dan tanggal berakhir tidak ditanam di aplikasi.

Buka detail lowongan, pilih tugas di **Asisten magang**, lalu tekan tombol tindakan. Misalnya, pilih **Kecocokan** dan masukkan “Excel, SQL” untuk melihat keterampilan yang disebut perekrut. Setelah itu, pilih **Wawancara** untuk berlatih menjelaskan pengalaman yang relevan.

| Pilihan | Yang kamu dapatkan | Cara kerja |
| --- | --- | --- |
| Ringkasan | Tugas dan syarat utama | Keenable Fetch membaca halaman perekrut. |
| Kecocokan | Daftar keterampilan yang bisa dicocokkan | Fetch mengekstrak syarat. Browser membandingkan kata yang kamu masukkan. |
| Perusahaan | Produk dan bidang usaha | Fetch membaca situs perusahaan yang dipilih server. |
| Lamaran | Daftar persiapan dan contoh poin CV | Fetch mengolah deskripsi posisi. Isi contoh dengan pengalaman nyata. |
| Wawancara | Tiga pertanyaan latihan dan panduan menjawab | Fetch menggunakan persyaratan posisi sebagai konteks. |
| Cek sumber | Tenggat, prosedur, biaya dan kontak yang disebut | Fetch menandai informasi yang tidak disebutkan. Tetap periksa identitas perekrut. |
| Posisi serupa | Hingga lima tautan magang | Keenable Search mencari berdasarkan bidang. Worker menyaring domain dan tautan ganda. |

[Contoh di ponsel](docs/screens/keenable-320.png) · [Contoh di tablet](docs/screens/keenable-768.png) · [Contoh di desktop](docs/screens/keenable-1440.png)

**Privasi dan akurasi.** Worker memilih sumber berdasarkan ID lowongan dan memakai instruksi tetap. CV, email, catatan pribadi, kata kunci pencarian pengguna, serta keterampilan yang kamu ketik tidak diteruskan ke penyedia AI. Hasil AI bisa keliru. Pencocokan kata tidak memprediksi peluang diterima. Pendaftaran dilakukan di situs perekrut.

### Ringkasan AI dan biaya

**[Coba OpenRouter gratis](docs/AI-PROVIDERS.md#openrouter-gratis)** dengan batas 20 panggilan per hari dan harga maksimum nol.

**[Ganti penyedia AI](docs/AI-PROVIDERS.md)** lewat konfigurasi Worker. Tabel di atas menjelaskan mode bawaan Keenable. Enam fitur teks juga mendukung Chat Completions langsung atau lewat LiteLLM. Pencarian posisi serupa tetap memakai Keenable. Gunakan `AI_PROVIDER=off` untuk menonaktifkan seluruh asisten.

[Antarmuka](apps/web/src/public-summary.tsx) memanggil [Worker](apps/api/src/public.ts) hanya ketika diminta. Hasil dapat digunakan kembali selama enam jam per tugas dan posisi. Pada mode Keenable saat cache kosong, berlaku pembatasan 10 permintaan per menit per IP dan 10 secara gabungan per lokasi edge. Katalog dan pencatatan manual tetap dapat digunakan saat AI gagal.

Produksi memakai `KEENABLE_MODE=auto` dengan secret `KEENABLE_API_KEY`. Tanpa kunci, mode ini memilih endpoint publik. Mode `keyed` mensyaratkan kunci, `public` hanya memakai akses publik dan `off` mematikan permintaan Keenable. Kegagalan permintaan berkunci tidak memicu pengiriman ulang otomatis. Batas laju tidak menjamin batas tagihan bulanan. [Pengaturan biaya dan rotasi](docs/PUBLIC-OPERATIONS.md) · [Kurasi terpisah untuk operator](#kurasi-lowongan-dengan-keenable).

## Akun pribadi

1. Pilih **Masuk → Belum punya akun? Daftar**. Gunakan nama pengguna, email dan sandi sepanjang 12–128 karakter. Pilih **Kirim tautan**, lalu buka email dan konfirmasi dengan sandi saat ini.
2. Masuk di perangkat lain menggunakan email atau nama pengguna yang sama. Simpanan, lamaran, catatan dan pengingat tersimpan di D1. Data tamu hanya berlaku dalam tab dan terpisah dari akun.
3. Pilih **Akun → Kirim ringkasan lamaran ke email saya** untuk menerima jumlah simpanan dan lamaran termasuk arsip. Fitur ini memerlukan email terverifikasi. Pengiriman hanya atas permintaan, maksimal sekali per jam.
4. Untuk memindahkan akun passkey dari [domain lama](https://magangkuy.luthfiagr.xyz/jelajah), masuk dengan passkey di sana dan pilih **Akun → Tambahkan email dan kata sandi** dalam lima menit. Pakai kredensial itu di domain baru.

Sesi berlaku tujuh hari. Saat terjadi konflik, ekspor salinan sebelum memuat ulang. Ekspor memuat simpanan, lamaran dan pengingat. Impor di menu Lamaran hanya memulihkan lamaran. Menghapus akun memerlukan login baru dalam lima menit.

### Pemulihan kata sandi

Pilih **Masuk → Lupa kata sandi?**, lalu masukkan email terverifikasi. Tautan verifikasi dan reset berlaku sekali selama 15 menit. Tunggu 90 detik sebelum meminta ulang. Setelah reset, seluruh sesi Magangkuy berakhir. Abaikan tautan yang tidak kamu minta. [Lihat tampilan pemulihan](docs/screens/public-reset-320.png).

### Pilihan pengirim

Resend mengirim email akun lokal dari `akun@auth.magangkuy.xyz`. Worker menggunakan Cloudflare Email Sending bila secret Resend tidak dipasang. Cloudflare hanya menerima tujuan yang sudah disetujui pada konfigurasi saat ini. Kegagalan Resend tidak memicu pengiriman ganda.

### Email magang

Setiap akun pribadi mendapatkan alamat unik di `@mhs.magangkuy.xyz`. Buka **Akun → Email magang**, verifikasi email akun dan konfirmasi Gmail tujuan. Tunggu status **Aktif** sebelum mencantumkannya di CV. Cloudflare Email Routing meneruskan pesan masuk ke Gmail. Balasan lewat Gmail dapat memperlihatkan alamat pribadi. Bila token otomatis belum tersedia atau izinnya ditolak, admin perlu menyelesaikan aktivasi.

[Panduan mahasiswa dan pengelola](docs/STUDENT-EMAIL.md) · [Tampilan ponsel](docs/screens/alias-320.png)

### Lingkungan uji gratis

[Masuk dengan Clerk Development](https://uji.magangkuy.xyz/masuk-clerk) · [Coba kotak masuk](https://uji.magangkuy.xyz/surat) · [Panduan pengelola](docs/PUBLIC-OPERATIONS.md#uji-terpisah)

Gunakan akun uji dan data fiktif. Login memakai layanan Clerk Development dan Google yang sesungguhnya. Data D1 terpisah dari produksi. Email mahasiswa hanya simulasi. Tidak ada pesan yang dikirim.

### Konfigurasi Google

[Clerk Production](https://magangkuy.xyz/masuk-clerk) sudah aktif. Google masih menunggu konfigurasi klien OAuth. Pengguna lama perlu masuk seperti biasa dan memilih **Hubungkan Clerk** dalam lima menit agar data tetap terhubung. Kesamaan email tidak menggabungkan dua akun. Clerk menangani autentikasi identitas barunya. Magangkuy mengelola sesi aplikasi dan data pribadi di D1. [Langkah aktivasi dan uji](docs/PUBLIC-OPERATIONS.md#clerk-dan-google).

## Rilis publik Cloudflare

Gunakan Node.js 24 dan pnpm. Dari root repositori, jalankan perintah berikut untuk menyiapkan salinan lokal.

```bash
pnpm install --frozen-lockfile
pnpm setup:public
pnpm dev:public
```

Buka `http://localhost:8790/jelajah`. Katalog membaca hingga 100 entri pertama per perusahaan melalui SmartRecruiters untuk Grab, Bosch Group dan Carousell Group. Hanya magang Indonesia yang lolos validasi yang tampil. Ketersediaan berubah mengikuti perekrut.

Worker publik terpisah dari data akademik dan akun uji. [Operasi dan rollback](docs/PUBLIC-OPERATIONS.md) · [Kontrak API](docs/API.md) · [Migrasi D1](docs/DATABASE.md#d1-pribadi) · [Pengujian](docs/QA.md) · [Status rilis](docs/PRODUCTION-READINESS.md)

---

## Edisi akademik dan akun pengujian terpisah


[Status demo, akun uji dan batas produksi](docs/PRODUCTION-READINESS.md)

**[English walkthrough with screenshots](docs/RELAY-DEMO.md)** · **[Coba Relay dengan target 16 minggu](https://magangkuy-staging.mlar.workers.dev/relay?weeks=16)** · [Panduan demo, pengujian dan status rilis](docs/RELAY-HANDOFF.md).

**Magangkuy Relay** · `pnpm dev` → `/relay?lang=en` atau `/relay`. [Panduan jaringan dan uji](tools/relay-README.md). Demo memakai contoh tetap, tanpa login, tanpa keputusan kampus, tanpa pengiriman lamaran.

[Portal perusahaan dan admin kampus](https://magangkuy-accounts.mlar.workers.dev/portal) · [Syarat akses dan MFA](docs/CLERK-ROLES.md). Hanya untuk akun uji yang ditugaskan, bukan pendaftaran admin mandiri.

[Masuk ke ruang kerja](https://magangkuy-accounts.mlar.workers.dev/ruang-kerja) · [Daftar akun uji](https://magangkuy-accounts.mlar.workers.dev/daftar)

Semua akun Clerk dengan email terverifikasi dapat menggunakan ruang pribadi. Profil, simpanan dan riwayat lamaran eksternal tersimpan di Supabase. Gunakan hanya data uji: ini Clerk development, bukan SSO kampus atau produksi institusi. Riwayat demo tetap di tab, bukan milik akun. Sentry staging menerima kode galat terbatas melalui Worker.

**[Buka demo](https://magangkuy-staging.mlar.workers.dev/beranda) · [Presentasi web](https://magangkuy-staging.mlar.workers.dev/presentasi.html) · [PDF 8 slide](docs/Magangkuy.pdf) · [Panduan lengkap](docs/PRESENTASI.md) · [Diagram 30 tabel](docs/SCHEMA.md)**

Untuk demonstrasi kelas, gunakan satu tab dan data fiktif. Buka Lamaran saat kosong, pilih **Coba 5 contoh lamaran**, lalu buka Beranda. Portal mitra dan kampus adalah simulasi, bukan login pengguna nyata.

![Katalog desktop Magangkuy](docs/screens/live-catalog-1440.png)

[Pratinjau desktop](docs/screens/live-catalog-1440.png) · [Pratinjau ponsel](docs/screens/live-catalog-390.png)

Magangkuy membantu mahasiswa menemukan peluang, menyiapkan berkas dan mengikuti perjalanan lamaran. **Akun institusi belum disetujui untuk data mahasiswa nyata.** Branch utama adalah `main`.

## Kurasi lowongan dengan Keenable

Kurasi operator memakai kuota organisasi bersama [Asisten magang](#asisten-magang). Periksa [penggunaan aktual](https://app.keenable.ai/console/billing) sebelum menjalankan pencarian massal. Setelah kuota habis, layanan dapat memakai saldo prabayar.

Operator menjalankan pencarian secara manual di mesin tepercaya dengan Node.js 24. Admin dapat meninjau hasil di **/publikasi → Lowongan magang → Impor kandidat Keenable**. Hanya judul dan tautan HTTPS yang dapat disalin ke kolom kosong. Periksa domain, izin mitra, isi dan tenggat sebelum menerbitkan. Impor tidak membuat publikasi, bookmark atau lamaran. Katalog dan pengisian manual tetap berfungsi tanpa Keenable.

| Variabel lingkungan operator | Pengaturan |
|---|---|
| `KEENABLE_ENABLED` | Hanya `true` mengaktifkan pencarian. Matikan dengan `false`. |
| `KEENABLE_API_KEY` | Injeksikan dari secret manager hanya ke proses operator. Jangan gunakan awalan `VITE_`, simpan di Git, atau tempel di chat. |
| `KEENABLE_UNTIL` | Opsional. Tanggal penghentian eksklusif `YYYY-MM-DD` pukul 00.00 UTC. Pilih tanggal paling lambat saat kredit berakhir. |
| `KEENABLE_MONTHLY_REQUESTS` | Opsional. Batas jumlah percobaan per bulan UTC, bilangan bulat positif. Sesuaikan dengan [harga dan saldo aktual](https://docs.keenable.ai/credits.md). |
| `KEENABLE_LEDGER` | Hanya jika batas lokal diatur. Path absolut berkas SQLite pada volume persisten satu mesin operator. Gunakan berkas yang sama setiap kali. |

Setelah variabel tersedia, jalankan dari root proyek. Gunakan bidang dan lokasi umum. Jangan masukkan nama mahasiswa, catatan, CV atau informasi privat.

~~~sh
pnpm --silent discover "Teknologi Bandung" > /tmp/kandidat-magangkuy.json
~~~

Satu eksekusi meminta hingga lima hasil dari [Search API](https://docs.keenable.ai/api-reference/search.md). Berkas di atas ditimpa oleh shell, termasuk saat pencarian gagal. Gunakan berkas baru untuk menyimpan hasil sebelumnya. Tidak ada pengulangan otomatis. Jika batas lokal diaktifkan, setiap percobaan menghabiskan satu slot lokal sebelum permintaan, termasuk saat gagal. Penghitung hanya menyimpan bulan dan jumlah. Batas ini tidak mencakup pemakaian lain di organisasi atau mesin dengan berkas berbeda. Pantau tagihan penyedia dan cabut kunci setelah program berakhir. Jalankan `node --test tests/keenable.test.mjs` untuk menguji tanpa biaya.

## Pengujian alur mahasiswa M18.3 dan M18.4

- `pnpm test:account` menjalankan build mode akun terisolasi dengan Clerk tiruan pada 320 dan 768 px. Arahkan `VITE_CATALOG_ORIGIN` pada build akun ke origin HTTPS katalog yang disetujui. Bawaan akun uji mengarah ke staging.
- `pnpm build` lalu `pnpm exec playwright test web.e2e.ts publishing.e2e.ts --project=320 --project=768` memeriksa katalog dan kurasi.
- `VITE_PERSONAL_WORKSPACE_ENABLED=true pnpm build` lalu `MK_WORKSPACE_E2E=1 pnpm exec playwright test workspace-account.e2e.ts --project=320 --project=768` menguji simpanan akun. Kembalikan build standar dengan `pnpm build`.
- Sebelum rilis, jalankan [verifikasi A–B–A](docs/ROADMAP.md#skenario-penerimaan-m18) di lingkungan uji yang disetujui. Lihat [syarat produksi](docs/PRODUCTION-READINESS.md).

## Mulai sesuai kebutuhanmu

| Kamu ingin… | Buka |
|---|---|
| Memahami apa yang sudah berjalan dan penghambat produksi | [Kesiapan layanan kampus](docs/PRODUCTION-READINESS.md) |
| Memahami tabel dan alur data tanpa membaca SQL | [Panduan database](docs/DATABASE-GUIDE.md) |
| Menjalankan aplikasi | Langkah lokal di bawah |
| Mengembangkan atau mengambil alih proyek | [Handoff](HANDOFF.md), [arsitektur](docs/ARCHITECTURE.md), [API](docs/API.md) |
| Mengoperasikan, mencadangkan dan memulihkan | [Panduan operasi](docs/OPERATIONS.md) |
| Meninjau kebutuhan kampus dan bukti uji | [SRS](docs/SRS.md), [QA](docs/QA.md) |
| Melihat diagram alur, relasi database dan hak tiap peran | [Blueprint portal](docs/PORTAL-BLUEPRINT.md) |
| Melanjutkan di komputer lain | [Panduan pindah perangkat](docs/DEVELOPMENT-TRANSFER.md) |

Versi tugas React sebelum integrasi tetap tersedia di [arsip akademik](https://github.com/PaKu211/frontend-magangkuy/tree/0c70f8afc423640598e17bdcef75edd9dda7348b).

[Buka Magangkuy staging](https://magangkuy-staging.mlar.workers.dev/beranda) · Pilih posisi terbuka, siapkan lamaran, buat CV contoh dan pantau tahapnya. Gunakan data fiktif. Pilihan hanya tersimpan di tab ini dan tidak dikirim ke perusahaan.

`/panduan` menjelaskan empat langkah mahasiswa dan FAQ, dengan referensi pola informasi [MagangHub Kemnaker](https://maganghub.kemnaker.go.id/). `/ruang-kerja` menampilkan status akun. Dengan flag default mati, tidak ada panggilan API privat. Di lingkungan pengujian berflag aktif, formulir profil memakai API, memeriksa versi dan menutup data ketika sesi berubah. Penyedia sesi nyata dan alur produksi lengkap masih memerlukan integrasi.

[Indeks spesifikasi](MAGANGKUY.md) · [Panduan agen](AGENTS.md) · [Progres](HANDOFF.md) · [Tahapan](docs/ROADMAP.md)

## Menjalankan lokal

Gunakan Node 24, pnpm 11.8.0 dan Python 3. Dari root branch produk, jalankan perintah berikut tanpa kredensial.

~~~sh
pnpm install --frozen-lockfile
pnpm dev
~~~

Windows dapat menjalankan frontend dan browser tests secara native. Tes PostgreSQL memakai Bash dan utilitas PostgreSQL; gunakan runner Linux jika WSL tidak tersedia.

Buka http://127.0.0.1:3000 lalu cari Bandung, simpan Product Designer, buka Tersimpan dan lepaskan bookmark. Katalog lokal memakai 18 lowongan sintetis. Bookmark tersimpan di sessionStorage selama tab terbuka dan tetap ada setelah refresh. Tidak ada sinkronisasi lintas perangkat. GET /api/v1/health harus menghasilkan hanya status ok. Bridge Vite meneruskan header terpilih, batas body 4 KiB secara default dan batas khusus sesuai endpoint. AUTH_ENABLED nonaktif secara default.

`/portal` menampilkan navigasi berbeda untuk siswa, admin kampus dan perusahaan berdasarkan sesi terverifikasi serta membership database. `/publikasi` menyediakan pengumuman/lowongan titipan dan mitra tanpa akun; `/pengumuman` adalah halaman publik. API akun memerlukan konfigurasi layanan dan migrasi; tidak memakai data simulasi sebagai pengganti ketika layanan gagal. [Panduan role Clerk](docs/CLERK-ROLES.md).

## Pemeriksaan

~~~sh
pnpm exec playwright install chromium firefox webkit
pnpm check
pnpm worker:check
~~~

Gunakan CHROMIUM_PATH bila memakai biner Chromium lokal. Pada Linux baru tambahkan --with-deps saat memasang browser jika diperlukan. Perintah check menjalankan validasi dokumen, lint, Vitest, TypeScript, build Vite dan Playwright. Test browser memakai dist dari build. Workflow GitHub berjalan untuk push dan PR ke `main`; tidak ada deploy otomatis. Pengujian profil berflag aktif dijelaskan di [QA](docs/QA.md).

## Struktur aplikasi saat ini

- `apps/web`: React, Vite, antarmuka mahasiswa, panduan dan portal evaluasi.
- `apps/api`: API Hono lengkap dan entrypoint staging terpisah khusus katalog.
- `packages/contracts`: validasi Zod dan aturan domain bersama; `packages/ui`: token tampilan.
- `packages/db`: migrasi SQL 001–014, fixture, rollback dan pengujian PGlite/PostgreSQL.
- `tests`: skenario unit, HTTP, database dan browser; `tools`: pemeriksaan dokumen, biaya, staging dan audit metadata database.
- Demo cloud menggunakan Supabase dan Cloudflare. Jalur akun tetap memerlukan sesi nyata, koneksi personal, scanner dan verifikasi lintas layanan.

Bagian milestone berikut adalah catatan perkembangan dan cara mencoba fitur. Untuk status operasional terbaru, dahulukan [kesiapan produksi](docs/PRODUCTION-READINESS.md) dan [handoff](HANDOFF.md).

## Riwayat implementasi per tahap

Bagian M5–M14 berikut adalah catatan historis. Untuk versi akademik saat ini gunakan [panduan presentasi](docs/PRESENTASI.md).

## M5 · Jelajah tanpa akun

Gunakan /jelajah atau /tersimpan. Contoh /jelajah?mode=Remote&field=Teknologi&sort=pay memperlihatkan filter yang dapat dibagikan. Chip filter cepat (`mode` dan `field`) terbentuk dinamis dari isi katalog, dilengkapi filter cepat **Berbayar** dan tenggat **≤ 7 hari**. Cari beberapa kata sekaligus, pilih filter, lalu klik judul untuk membuka detail. Kembali memulihkan pencarian. Pilih dua atau tiga kartu untuk membandingkan. Tombol Bandingkan di header juga membuka pemilih posisi.

Tanggal simulasi tetap 21 Desember 2026 WIB. Nama, kompensasi, badge mitra dan tenggat bersifat ilustratif. Tidak ada pengiriman lamaran, verifikasi kampus sungguhan atau akses Clerk. Saat penyimpanan tab diblokir bookmark hanya bertahan dalam memori halaman. Untuk melihat tangkapan layar uji, unduh artifact catalogue-screens dari GitHub Actions.

## M6 · Lamaran saya

[Desktop](docs/screens/tracker-1440.png) · [Daftar ponsel](docs/screens/tracker-390.png) · [Riwayat ponsel](docs/screens/timeline-390.png)

1. Buka Lamaran untuk mencoba lima contoh saat daftar kosong. Atau pilih judul lowongan di Jelajah lalu Catat lamaran. Setiap posisi katalog memiliki satu catatan per tab, terpisah dari bookmark.
2. Ubah tahap dari Persiapan ke Dilamar melalui konfirmasi “Saya sudah melamar”. Coba Tes, Wawancara, lalu Penawaran. Tahap terminal dikunci. Semua perubahan merupakan pencatatan pribadi. Tidak ada data yang dikirim ke perusahaan.
3. Tambah, edit atau hapus catatan uji. Arsipkan untuk mengeluarkan dari daftar, lalu pulihkan untuk mengedit kembali. Arsip tidak mengubah status atau riwayat. Angka ringkasan hanya mencakup daftar di luar arsip.
4. Buka **Cadangan** untuk mengekspor CSV (ringkasan tanpa isi catatan) atau JSON (seluruh riwayat dan catatan termasuk arsip), atau mengimpor kembali berkas `.json` hasil ekspor Magangkuy (tervalidasi, maks. 2 MB / 200 entri) dengan pilihan **Gabungkan** atau **Ganti semua**. Gunakan pengalih **Daftar / Papan tahap** untuk memantau progres dalam enam kolom Kanban dan memajukan tahap langsung dari kartu. Hapus contoh melalui tombol di bawah daftar setelah selesai. Tindakan ini tidak menghapus unduhan atau bookmark.

Mode tanpa akun memakai sessionStorage untuk data simulasi. Data dapat dibaca oleh siapa pun yang memegang tab. Pakai data sintetis saja. Menutup tab dapat menghilangkan semua perubahan. Saat storage browser diblokir, data hanya ada dalam memori sampai reload. File JSON tidak terenkripsi; sinkronisasi antarperangkat dan pengiriman lamaran internal resmi belum diaktifkan.

## M7 · Lowongan eksternal

[Formulir desktop](docs/screens/external-1440.png) · [Formulir ponsel](docs/screens/external-390.png) · [Detail ponsel](docs/screens/external-detail-390.png)

1. Buka **Lamaran → Tambah eksternal**. Isi posisi dan perusahaan. Untuk peluang yang belum dilamar, pilih **Persiapan**. Untuk riwayat yang sudah dikirim, pilih **Sudah dilamar** dan isi tanggal kirim dalam WIB.
2. Jika tersedia, tambahkan tautan HTTPS publik, tenggat dan catatan contoh. Hindari tautan pribadi dan URL bertoken. Tenggat lampau tetap bisa dicatat. Sistem tidak mengunjungi tautan saat menyimpan dan tidak memverifikasi penyedia.
3. Jika ada kecocokan dengan daftar aktif atau arsip, pilih **Periksa lagi** untuk membetulkan data atau **Tetap simpan** jika keduanya memang berbeda.
4. Pilih **Eksternal** di filter sumber. Gunakan **Edit lowongan** untuk membetulkan posisi, perusahaan, tautan atau tenggat tanpa mengubah riwayat. Perubahan tahap dan catatan menggunakan kontrol tersendiri. Pulihkan entri arsip sebelum mengeditnya.

Batas mode simulasi M6 tetap berlaku. CSV mengecualikan tautan dan catatan. JSON memuat keduanya. Membuka tautan di tab baru menghubungkan browser ke situs tujuan tanpa mengubah tahap di Magangkuy.

## M8 · Beranda

[Desktop](docs/screens/dashboard-1440.png) · [Tablet](docs/screens/dashboard-768.png) · [Ponsel](docs/screens/dashboard-390.png) · [Ponsel kecil](docs/screens/dashboard-320.png)

1. Buka **Beranda** atau /beranda. Pengunjung baru tetap masuk lewat Jelajah. Jika belum ada data, pilih **Jelajahi lowongan** atau **Catat lamaran**.
2. Untuk mencoba pergantian hari, catat tiga lowongan eksternal contoh dengan tenggat kemarin, hari ini dan besok. Agenda mengurutkan tenggat yang terlewat, hari ini dan tujuh hari berikutnya. Tanggal mengikuti jam perangkat dalam WIB. Katalog M5 menggunakan data contoh tetap per 21 Desember 2026 sehingga label relatif di Jelajah bisa berbeda.
3. Pilih baris agenda untuk membuka detail. Mencatat posisi tersimpan tidak menggandakan tenggat. Pindah dari Persiapan ke Dilamar untuk mengeluarkan tenggat pendaftaran dari agenda. Arsip menyembunyikan lamaran dari Beranda.
4. Ringkasan memisahkan jumlah bookmark, lamaran yang pernah dikirim dan bagian dari lamaran terkirim yang masih dalam proses. Ketiga angka ini tidak dijumlahkan. Empat perubahan tahap terbaru membuka detail lamaran terkait.

Semua data pribadi simulasi tetap terbatas pada tab ini. Beranda menampilkan jadwal lokal dari M9. Jika katalog tidak tersedia, data eksternal tetap tampil dan tombol Coba lagi memuat ulang katalog.

## M9 · Pengingat dan notifikasi

[Desktop](docs/screens/notifications-1440.png) · [Tablet](docs/screens/notifications-768.png) · [Ponsel](docs/screens/notifications-390.png) · [Ponsel kecil](docs/screens/notifications-320.png) · [Edit jadwal](docs/screens/edit-reminder-390.png)

1. Buka detail lamaran aktif dan pilih **Atur pengingat**. Untuk lowongan yang disimpan, buka **Tersimpan** lalu atur pengingat pendaftaran. Ikon lonceng membuka /notifikasi dari halaman mana pun.
2. Tentukan waktu dalam WIB. Untuk mencoba, pilih satu atau dua menit dari sekarang. Pengingat pendaftaran harus sebelum penutupan. Tes, wawancara dan tindak lanjut bisa dijadwalkan terpisah pada lamaran. Jam yang dipilih adalah waktu notifikasi.
3. Beranda menampilkan hingga tiga jadwal terdekat. Di **Terjadwal**, pilih **Ubah** atau **Batalkan**. Saat waktunya tiba, periksa **Kotak masuk**, buka detail terkait, tandai dibaca, atau pilih **Baca semua**.
4. Setelah melamar, pengingat pendaftaran berhenti. Mengarsipkan atau mengakhiri lamaran membatalkan jadwal tersisa. Melepas bookmark menghapus pengingat dan notifikasi bookmark itu. Urungkan hanya memulihkan bookmark.

Mode simulasi satu tab. Biarkan tab terbuka. Jika browser menunda timer, pemeriksaan dilanjutkan saat tab aktif. Menutup tab dapat menghapus seluruh jadwal. Gunakan data contoh. Tidak ada email, push sistem, sinkronisasi akun atau layanan pengingat latar belakang. Ekspor M6 hanya memuat data lamaran.

## M10 · Dokumen saya

[Desktop](docs/screens/documents-1440.png) · [Tablet](docs/screens/documents-768.png) · [Ponsel](docs/screens/documents-390.png) · [Layar kecil](docs/screens/documents-320.png) · [Pemilih PDF](docs/screens/picker-390.png)

1. Buka **Dokumen**, pilih CV, portofolio, transkrip atau surat lamaran. Tekan **Tambah CV** atau tombol sesuai jenis yang dipilih.
2. Pilih **Gunakan PDF contoh** atau unduh contoh dan pilih kembali lewat **Pilih PDF contoh**. Hanya salinan persis contoh untuk jenis dan nomor versi saat ini yang diterima. Batas ukuran per versi 5 MiB.
3. Buka detail lowongan katalog di Jelajah, lalu **Catat lamaran → Pilih lampiran**. Pilih versi yang siap dan simpan. Selama tahap Persiapan, pilih **Tanpa lampiran** untuk melepaskannya. Pilihan terkunci setelah melamar. Tidak ada pengiriman atau pembagian berkas.
4. Kembali ke Dokumen, tambahkan versi baru dan lihat versi lama tetap terhubung ke lamaran. Label versi (`v{n}`, `Terbaru`, jumlah lamaran, dan status `Siap`/`Diblokir`) serta tombol **Pratinjau PDF** memudahkan peninjauan dalam mode Ringkasan dokumen maupun Tampilan PDF asli. Versi yang belum dipakai dapat dihapus. Nomor versi tidak digunakan ulang.

Gunakan data sintetis saja. Jangan pilih berkas pribadi. Browser membaca berkas sementara untuk membandingkan isinya. Hanya metadata versi contoh yang disimpan di sesi tab. PDF unduhan dibuat ulang secara lokal. Menutup tab dapat menghapus riwayat, sementara salinan yang diunduh tetap ada di perangkat. Penyimpanan privat dan pemindaian produksi belum terhubung.

## M11 · Impor teks lowongan

Buka **Lamaran → Tambah eksternal** di `/lamaran/baru`. Pilih **Impor teks lowongan**, lalu **Coba contoh** atau tempel pengumuman publik. Untuk mencoba klasifikasi tanpa label, tempel dua baris berikut dan centang **Bantu dengan AI lokal**.

```text
Data Engineer Intern
PT Cakra Digital
```

Klik **Tinjau hasil**. Bandingkan tiap saran dengan kutipannya, koreksi isian dan pilih kolom. Isian lama tidak dipilih untuk ditimpa secara otomatis. Lokasi, sistem kerja, durasi dan uang saku masuk ke catatan pribadi bila dipilih. **Pakai** hanya mengubah formulir. **Simpan lamaran** menyimpan pilihan dalam simulasi sesi tab M7. Tidak ada pengiriman lamaran ke perusahaan.

Gunakan data sintetis untuk pengujian. Hindari CV, nomor pribadi dan tautan privat. Pemeriksaan pola tidak dapat mengenali semua data sensitif. Seluruh impor UI berjalan di browser tanpa kunci API atau koneksi ke penyedia model. AI lokal mati saat panel dibuka. Jalankan `pnpm benchmark:import` untuk melihat hasil per bidang.

[Tempel teks](docs/screens/paste-390.png) · [320 px](docs/screens/import-320.png) · [390 px](docs/screens/import-390.png) · [Tablet](docs/screens/import-768.png) · [Desktop](docs/screens/import-1440.png)

## M12 · Portal mitra dan lamaran internal

Dari **Beranda**, buka **Portal mitra** di bagian bawah halaman. Gunakan tab yang sama untuk semua langkah. Data simulasi M12 disimpan terpisah dari pelacak mahasiswa dan katalog publik.

1. Di `/mitra`, pilih Studio Karsa. Buat lowongan, simpan draf, periksa lalu ajukan ke kampus. Status berhenti di Dalam tinjauan hingga moderator independen mengambil keputusan. Mitra tidak dapat menerbitkan sendiri. Pilih Ruang Kreasi untuk mencoba organisasi yang belum terverifikasi.
2. Klik **Tampilan mahasiswa** untuk menuju `/simulasi-internal`. Pilih salah satu lowongan contoh yang sudah terbit. Periksa penerima, profil, kebijakan simulasi dan versi CV. Gunakan CV contoh bawaan atau versi siap dari simulasi Dokumen M10. Centang persetujuan dan kirim simulasi.
3. Kembali ke **Portal mitra → Kandidat**. Cari Alya, buka detail lalu konfirmasi perubahan tahap. Pilih Penawaran untuk mencoba respons mahasiswa.
4. Buka kembali **Tampilan mahasiswa → Riwayat**. Mahasiswa bisa menerima atau menolak tawaran, atau menarik lamaran yang masih aktif. Kandidat yang menarik lamaran hilang dari daftar perekrut.

Hanya gunakan data contoh. Profil organisasi bersifat baca saja. Berkas asli, akun Clerk, email, publikasi katalog dan pengiriman lamaran produksi tidak diaktifkan. Menutup tab mengakhiri simulasi sesuai perilaku penyimpanan browser.

[Portal desktop](docs/screens/partner-1440.png) · [Tablet](docs/screens/partner-768.png) · [Ponsel](docs/screens/partner-390.png) · [320 px](docs/screens/partner-320.png) · [Kandidat](docs/screens/candidates-1440.png) · [Kandidat mobile](docs/screens/candidates-390.png) · [Persetujuan](docs/screens/consent-390.png)

## M13 · Portal kampus

1. Di **Simulasi lamaran internal**, pilih **Laporkan lowongan**. Isi kategori dan keterangan tanpa informasi pribadi. Simpan nomor pengaduan yang muncul.
2. Buka **Portal kampus** di tab yang sama. Di **Pengaduan**, periksa laporan dan simpan alasan penyelesaian. Tinjau hasil di **Audit** dan kembali ke tampilan mahasiswa untuk melihat statusnya.
3. Di **Lowongan**, periksa detail People Operations Intern lalu terbitkan atau kembalikan dengan alasan. Di **Mitra**, coba verifikasi Ruang Kreasi. Penangguhan menutup lowongan yang sudah diajukan. Verifikasi ulang tidak membuka kembali lowongan tersebut.
4. Di **Anggota**, coba tangguhkan anggota contoh. Jika tab sudah berisi simulasi M12 tanpa anggota, gunakan sesi baru. Empat pelamar contoh belum cukup untuk menampilkan angka. Kirim satu lamaran sebagai mahasiswa contoh untuk melihat jumlah lima pelamar unik.

Semua peran dan MFA di browser adalah simulasi. Gunakan data sintetis saja. Portal ini tidak mengubah katalog publik.

[Desktop](docs/screens/campus-1440.png) · [Tablet](docs/screens/campus-768.png) · [Ponsel](docs/screens/campus-390.png) · [Layar kecil](docs/screens/campus-320.png)

## M14 · Kualitas

Jalankan `pnpm check` untuk seluruh pemeriksaan lokal, termasuk Firefox dan WebKit. Untuk mengulang pengukuran setelah build, gunakan `pnpm test:e2e --project=lab --workers=1`. Lima kunjungan baru mengukur katalog pada lebar 390 piksel. Pengujian gagal bila JavaScript awal melebihi 150 KiB gzip atau p75 CLS melebihi 0,1. LCP dan INP dicatat terpisah dari target lapangan.

Lihat [hasil N01–08](docs/QA.md#m14--hasil-lokal) dan [simulasi biaya](docs/OPERATIONS.md#m14--evaluasi-biaya). Semua pengujian memakai data contoh. Akses produksi tetap nonaktif.

## M14.2 · Database tanpa Clerk

Migrasi dan tes lokal tersedia di packages/db. Jalankan `pnpm test` untuk skenario PGlite. Untuk dua koneksi PostgreSQL nyata gunakan `pnpm test:postgres` sebagai pengguna biasa dengan Bash, OpenSSL, initdb, pg_ctl dan psql PostgreSQL 15+ di PATH. Skrip membuat cluster sementara pada 127.0.0.1 port sementara yang dipilih otomatis dan membersihkannya setelah pengujian. Tidak memerlukan DATABASE_URL atau akun cloud.

Baca [urutan migrasi dan rollback](docs/DATABASE.md) serta [cakupan tes](docs/QA.md). Antarmuka masih menggunakan simulasi. Adapter akun M14.3 dijelaskan di bawah.

## M14.3 · API akun dan PostgreSQL

Bookmark, lamaran eksternal, arsip, riwayat dan catatan memiliki adapter persisten. Jalankan `pnpm test` untuk validasi kontrak dan `pnpm test:postgres` untuk pengujian HTTP dengan PostgreSQL sementara melalui TLS. Uji lokal menggunakan dua akun sintetis dan tidak menghubungi Clerk. Verifikator sintetis hanya berada di berkas tes.

Mode akun nonaktif secara default. Untuk lingkungan akun, terapkan migrasi 001–004 dan gunakan kredensial runtime dengan TLS terverifikasi. Server memerlukan AUTH_ENABLED=true, PERSONAL_ENABLED=true, APP_ORIGIN, CLERK_ISSUER serta DATABASE_URL atau binding HYPERDRIVE. Jangan memasukkan rahasia ke variabel frontend. Lihat [kontrak API](docs/API.md) dan [prosedur migrasi](docs/DATABASE.md).

UI masih menggunakan data contoh per tab. ID katalog simulasi tidak otomatis tersedia di PostgreSQL. Menyalakan flag server tidak mengunggah data browser dan tidak mengaktifkan antarmuka login.

## M14.4 · Dokumen privat dan versi CV

API menyimpan metadata versi di PostgreSQL dan PDF di bucket R2 privat. Jalankan `pnpm test:postgres` untuk menguji reservasi, unggah, karantina, tiket unduh dan penghapusan dengan Miniflare lokal. Identitas dan pemindai disimulasikan dalam tes. UI Dokumen masih memakai PDF contoh.

Fitur nonaktif secara default. Setelah migrasi 001–006, server membutuhkan konfigurasi autentikasi dan database seperti M14.3, DOCUMENTS_ENABLED=true, DOCUMENT_RATE_SECRET serta binding PRIVATE_DOCUMENTS dan PDF_SCANNER. Flag PERSONAL_ENABLED terpisah. Lihat [syarat aktivasi](docs/API.md) sebelum uji staging.

## M14.5 · Kuota dan pembersihan dokumen

API membatasi permintaan per akun dan sumber. Worker terjadwal terpisah menangani unggahan terbengkalai dan mengulang penghapusan dari R2. Pembersihan nonaktif secara default. Jalankan `pnpm test:postgres` untuk skenario lokal dan `pnpm worker:check` untuk memeriksa kedua paket tanpa deploy. Baca [prosedur operasi](docs/OPERATIONS.md) dan [migrasi 006](docs/DATABASE.md) sebelum aktivasi.

## M14.6 · Backend terintegrasi

PR #6–#9 sudah tergabung di main. Gunakan Node sesuai .node-version dan Python 3. Periksa aplikasi dengan pnpm check, transaksi serta rollback dengan pnpm test:postgres dan kedua Worker dengan pnpm worker:check. Seluruhnya menggunakan data sintetis. Backend akun dan layanan privat tetap nonaktif sampai staging siap. Lihat docs/OPERATIONS.md untuk batas operasional.

## Penugasan perekrut

Di satu tab simulasi, buka /kampus → Perekrut. Cari posisi terbit, pilih Tugaskan untuk Nara dan isi alasan. Buka Portal mitra → Kandidat untuk memeriksa hasilnya. Kembali ke Perekrut, cabut akses lalu periksa lagi. Bagas bisa ditugaskan secara terpisah. Identitas mitra simulasi tetap Nara. Data simulasi tersimpan per tab dan terpisah dari katalog PostgreSQL.

[Tampilan ponsel kecil](docs/screens/recruiters-320.png) · [Ponsel](docs/screens/recruiters-390.png) · [Tablet](docs/screens/recruiters-768.png) · [Desktop](docs/screens/recruiters-1440.png)

## M14.9 · Integrasi data dan kesiapan demo

[Handbook](docs/handbook/README.mdx) · [Arsitektur](docs/ARCHITECTURE.md) · [Runbook staging](docs/OPERATIONS.md)

Jalankan pnpm dev untuk mencoba simulasi lokal. Di /jelajah, katalog persisten memuat 18 posisi per halaman saat CATALOG_ENABLED aktif dengan koneksi PostgreSQL. Mode contoh tetap menjadi bawaan lokal. `/masuk` memakai Clerk development bila `VITE_CLERK_PUBLISHABLE_KEY` disediakan; tanpa variabel itu tidak ada provider/login. `/akun/mahasiswa`, `/akun/mitra`, dan `/akun/kampus/{uuid}` masih merupakan alur backend terpisah dan belum menjadi layanan personal publik.

Pratinjau dari tes browser dengan data sintetis

- Katalog [ponsel](docs/screens/paging-390.png) dan [desktop](docs/screens/paging-1440.png)
- Ruang akun [ponsel](docs/screens/portal-390.png) dan [desktop](docs/screens/portal-1440.png)

## Demo kampus

[Buka simulasi publik](https://magangkuy-staging.mlar.workers.dev/jelajah) · 24 lowongan sintetis dari Supabase. Gunakan data fiktif.


[Pratinjau ponsel](docs/screens/demo-390.png) · [Pratinjau desktop](docs/screens/demo-1440.png). Keduanya memakai 12 contoh lokal. Jalankan `pnpm build:demo` lalu `pnpm exec vite preview apps/web` untuk melihat penanda demo dan tautan simulasi. Vite menggunakan API pengembangan. Worker staging memiliki API khusus baca. Lihat [prosedur](docs/OPERATIONS.md) dan [status verifikasi](HANDOFF.md).

## M14.12 · Ruang kerja mahasiswa

Buka `/masuk` untuk sesi Clerk development dan `/ruang-kerja` untuk onboarding serta batas akun. Untuk build lokal, gunakan `VITE_CLERK_PUBLISHABLE_KEY` development dari environment aman (nilai publishable bukan secret); jangan gunakan kunci development pada rilis produksi. Build staging 24 Desember telah diuji dan dideploy dengan instance tersebut. CI/build ulang perlu diberi environment variable yang sama jika rute login harus tetap tersedia. Flag `VITE_PERSONAL_WORKSPACE_ENABLED` default mati; API personal staging tetap ditutup. Login belum mengaktifkan persistensi data, dokumen, pengajuan, ekspor atau penghapusan.
