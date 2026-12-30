# Matriks penerimaan dan verifikasi

Uji kesiapan F01-P dengan `node --test tests/clerk-readiness.test.mjs` dan `pnpm check:clerk`. Kunci test, domain salah, Google mati, pengalihan dan koneksi gagal harus menghasilkan pemeriksaan gagal. Uji OAuth nyata tetap diperlukan.

## Pemeriksaan rilis publik · 29 Desember 2026

- Uji produksi dengan tiga konteks Chromium (320, 1440 dan 768 px) memeriksa pendaftaran, masuk dengan email atau nama pengguna, penolakan kata sandi salah, sinkronisasi UUID simpanan di D1 dan pencabutan sesi setelah akun dihapus. Katalog diisolasi. Permintaan verifikasi kembali menghasilkan 200 setelah kunci Resend pertama dicabut.
- Uji Keenable berkunci pada satu lowongan Grab menghasilkan tujuh respons 200. Pengamatan awal 0,64–2,52 detik per tugas. Pengulangan setelah rilis 0,05–0,19 detik. Ini sampel fungsional dengan cache, bukan SLA atau penilaian akurasi. Periksa juga sumber dan hasil kosong. Uji keyboard Enter pada Ringkasan dan isian Kecocokan di [320](screens/keenable-320.png), [768](screens/keenable-768.png) dan [1440](screens/keenable-1440.png) tanpa luapan horizontal.
- Uji Clerk terisolasi pada Chromium 390 px memuat email dan tombol Google dari instance development dengan opsi lokal. Uji unit memakai JWKS sintetis, SQLite dalam memori dan migrasi D1. Cakupan meliputi azp salah, bukti lama, replay, identitas berbeda, penautan akun lama dan cascade. Login Google riil belum diuji.
- Beri jeda satu menit antar skrip akun pada IP dan server lokal yang sama jika mencapai 429. Pisahkan server email sintetis dari uji sandi dan passkey. Opsi login memiliki bucket sendiri.

- [Katalog](screens/public-catalog-1440.png) memuat 10 posisi magang dari Grab, Bosch Group dan Carousell Group saat diperiksa. Pencarian, detail, Enter, simpan dan lacak sesudah reload diuji di Chromium 320 dan 768 px. Pada 1440 px, cek persistensi simpanan setelah reload, perbandingan dua posisi dan formulir eksternal. Rute `/relay` serta `/api/v1/me` memberi 404. Tidak ada lamaran yang dikirim.
- [Ringkasan Keenable](screens/public-summary-320.png) memberi HTTP 200 pada 320 dan 768 px. Bandingkan keluaran Workshop Intern (Balikpapan) dengan [sumber Bosch](https://jobs.smartrecruiters.com/BoschGroup/744000169079849). Keenam tugas tercakup, termasuk pemeriksaan BOQ dan pemantauan lembar pemeliharaan. Syarat Teknik Mesin, aplikasi Office dan bahasa sesuai sumber. Satu sampel ini tidak mengukur akurasi seluruh katalog. Mode publik tanpa kunci tidak mengonsumsi kredit organisasi. Pembatasan per menit dan cache dijelaskan di [API](API.md).
- `tests/public.test.ts` menguji validasi sumber, isolasi rute, origin asing, kuota, kunci hilang, gangguan sumber, penarikan lowongan, payload AI dan penolakan HTML. Verifikasi ulang setelah perubahan domain. Pengumpulan data tetap terbatas pada kanal publik.

## M18.3 dan M18.4 · Regresi perjalanan mahasiswa

- F01/F04 · T01/T04. Jalankan `pnpm test:account` pada Chromium 320 dan 768 px. Alias Clerk hanya ada di build sementara `tools/test-account.mjs`. Uji tautan pembatalan ke detail katalog, navigasi dua arah masuk/daftar, kedua tujuan setelah autentikasi, UUID rusak, parameter asing dan penutupan internal. Di `tests/web.e2e.ts`, jam browser melewati tenggat saat detail eksternal masih terbuka. Pastikan tautan pendaftaran hilang.
- F05/F06 · T05/T06. `tests/workspace-account.e2e.ts` menyimulasikan 503, klik ganda pada percobaan ulang, muat ulang dan gangguan jaringan saat melepas. Pastikan jumlah 0 → 1 → 1 → 0, satu permintaan simpan sukses, riwayat bertahan dan tidak ada lamaran otomatis. `tests/web.e2e.ts` memeriksa URL filter dan posisi gulir setelah Escape.
- F14/F18 · Kurasi opsional. `node --test tests/keenable.test.mjs` menguji batas biaya, konfigurasi, URL dan kegagalan penyedia. `tests/publishing.e2e.ts` memeriksa berkas tidak aman, pilihan dengan Enter, larangan menimpa isian serta ketiadaan POST saat impor. Uji lokal tidak membuktikan izin MFA nyata atau saldo kredit.

## M18.1 · Batas penyimpanan di detail

Di `/jelajah`, buka Frontend Developer dengan Enter. Periksa deskripsi tombol Simpan dan Catat lamaran dengan pembaca layar. Tekan Spasi pada Simpan: tombol berubah menjadi terpilih, tetapi belum ada lamaran. Tekan Enter pada Catat lamaran: tahap Persiapan tetap terlihat setelah memuat ulang tab. Uji otomatis `tests/tracker.e2e.ts` memeriksa deskripsi aksesibel dan navigasi keyboard, bukan suara pembaca layar atau sesi akun nyata.

Pada 28 Desember 2026, staging `fd61daa` lulus `node tools/check-demo.mjs` (12 permintaan). Pada [contoh Desainer Produk](https://magangkuy-staging.mlar.workers.dev/lowongan/19ff8409-4047-4562-b852-b14055e0970b), Spasi mengubah status Simpan. Siapkan lamaran membuka tahap Persiapan untuk ID yang sama dan tahap itu tetap terlihat setelah muat ulang. Enter juga membuka Persiapan pada posisi kedua. Tautan Kelola simpanan akun memuat ID posisi pertama. Pemeriksaan berhenti sebelum login, tanpa pengiriman ke perusahaan.

## Skenario penerimaan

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

Perluasan T14/T18 (F14/F18), 24 Desember 2026: `tests/publishing.test.ts` memeriksa role, MFA, origin, validasi dan idempotency key pada HTTP. `apps/api/src/session.test.ts` memeriksa klaim sesi bertanda tangan, sumber role dan umur MFA. `packages/db/publishing.test.ts` memeriksa migrasi data lama, RLS, lintas kampus, mitra tanpa akun, replay, audit atomik, pencabutan membership dan rollback. `tests/publishing.e2e.ts` memeriksa keyboard, retry dengan key sama, zona WIB, penghapusan formulir saat sesi berubah, teks pengumuman dan layar 320/1440. Bukti aktual ada di HANDOFF; MFA browser dan respons API pada tes e2e bersifat sintetis.

Portal peran: `tests/core.test.ts` memeriksa `/me/access` mengambil role dari sesi dan membership database, menolak role tulis/query, akun tidak aktif dan sesi kosong, serta berjalan tanpa flag penerbitan. `tests/role-portal.e2e.ts` memeriksa menu tiga peran, membership kosong, pergantian sesi, kegagalan API, keyboard dan overflow. Tes publikasi juga memastikan kampus/jenis pilihan tetap benar setelah menyimpan dua mitra berurutan.

- Vitest menguji transisi, batas waktu, validasi, parser dan DTO. Integrasi memakai PostgreSQL sungguhan sementara, role runtime nonpemilik, pool lintas akun dan transaksi rollback.
- Playwright menjalankan T01–T18 sesuai modul aktif. N01, N03, N08 meliputi performa, keyboard dan perangkat nyata. N02 dan N06 memerlukan staging. N04 dan N07 menguji isolasi dan gangguan layanan. N05 mengikuti [runbook](OPERATIONS.md).
- Grid katalog menahan 12 placeholder saat halaman pertama dimuat, lalu menggantinya dengan 12 hasil. Navigasi ponsel memakai kisi empat kolom dua baris; tes e2e memeriksa jumlah placeholder, kestabilan baris sesudah font dimuat, dan overflow horizontal.
- Simpan hasil berupa commit, lingkungan, tanggal, fixture, expected, actual, bukti tersanitasi, status dan pemilik tindak lanjut. Pisahkan skipped dari passed.
- Pilot P5 memerlukan semua kasus aktif lulus, tidak ada bug kritis terbuka, restore terukur dan persetujuan kampus. Kegagalan akses lintas akun menghentikan pilot. Fitur AI boleh tetap dimatikan jika T13 gagal.

## T13 · Hasil M11

Jalankan `pnpm benchmark:import`. Lima puluh pengumuman sintetis mencakup label bilingual, baris tanpa label, tanggal ambigu atau tidak valid, konflik, tautan berisiko dan instruksi sisipan. Nilai yang tidak ditentukan di acuan dianggap null. Presisi membagi jumlah benar dengan jumlah terisi. Cakupan benar membagi jumlah benar dengan jumlah acuan. Hitung terpisah usulan tanpa acuan atau tanpa bukti.

| Bidang | Acuan | Benar tanpa model | Benar dengan model | Terisi dengan model | Rekaan |
|---|---:|---:|---:|---:|---:|
| Posisi | 24 | 14 | 23 | 23 | 0 |
| Perusahaan | 19 | 9 | 17 | 17 | 0 |
| Tenggat | 8 | 8 | 8 | 8 | 0 |
| Tautan | 6 | 6 | 6 | 6 | 0 |
| Lokasi | 7 | 7 | 7 | 7 | 0 |
| Sistem kerja | 7 | 7 | 7 | 7 | 0 |
| Durasi | 7 | 7 | 7 | 7 | 0 |
| Uang saku | 7 | 7 | 7 | 7 | 0 |
| Total | 85 | 65 | 82 | 82 | 0 |

Presisi terisi 100% per bidang pada sampel ini. Cakupan benar naik dari 76,5% menjadi 96,5%. Satu posisi dan dua perusahaan terlewat. Hasil sintetis ini belum mengukur kinerja pada pengumuman kampus nyata. Sebelum pilot, ulangi dengan sampel berizin yang dianonimkan dan ditandai secara independen.

tests/imports.e2e.ts menguji keyboard, ukuran layar 320/390/768/1440, sunting dan pilih, pelestarian isian manual, penyimpanan eksplisit serta tidak adanya pengiriman teks ke API. Pengujian adapter sintetis mencakup flag mati, input salah, kuota ditolak dan timeout. Provider eksternal tidak dipakai.

## M12 · T14–16

Jalankan `pnpm test` untuk aturan domain dan rute HTTP serta `pnpm build` lalu `pnpm exec playwright test partner` untuk dua perjalanan pengguna pada masing-masing lebar 320, 390, 768 dan 1440 piksel.

- T14 menguji status draf, validasi versi, larangan persetujuan sendiri, moderator tanpa MFA atau berbeda kampus, pengembalian dengan alasan, pengeditan setelah terbit dan kemitraan tidak aktif. Browser memeriksa navigasi keyboard, pergantian organisasi, filter serta draf yang tetap privat setelah reload.
- T15 menguji tiga permintaan HTTP serentak melalui adapter uji berseri. Dua permintaan dengan kunci sama mendapat tanda terima identik, satu dengan kunci lain mendapat konflik. Hanya ada satu lamaran, satu peristiwa dan satu entri outbox in_app. Persetujuan salah, tenggat lewat, dokumen asing atau tidak siap dan versi berulang ditolak. Mengganti versi pilihan mengosongkan centang persetujuan. Riwayat lama tetap memuat referensi versi semula.
- T16 menguji pencabutan penugasan antarpermintaan, daftar kolom yang boleh dibagikan, pembatasan transisi, tahap terminal, tanggapan tawaran dan penarikan. Browser memeriksa perubahan dari kedua tampilan dalam tab yang sama tanpa permintaan tulis jaringan.

Batas pembuktian meliputi penyimpanan simulasi dan adapter uji. Ulangi pada dua koneksi PostgreSQL independen, termasuk rollback saat penulisan outbox gagal, RLS lintas organisasi, pencabutan akses berkas dan sesi nyata sebelum pilot. Moderasi dan pelaporan T17–18 dilanjutkan di M13.

## T17–18 · Kampus

Jalankan pnpm test, pnpm build dan pnpm test:e2e tests/campus.e2e.ts tests/partner.e2e.ts.

- T17 menguji tanda terima, duplikasi, input palsu, pembatasan lingkup antrean dan audit, kerahasiaan pelapor, versi usang dan keputusan yang bertahan setelah muat ulang.
- T18 menguji MFA, konflik kepentingan, penangguhan, larangan mengubah akses sendiri, pemisahan kampus dan hitungan empat atau lima orang unik. Playwright memeriksa Enter, Escape, lebar halaman dan dialog serta alur keputusan pada 320, 390, 768 dan 1440 px.
- Sebelum pilot, uji kembali dengan akun institusi, MFA nyata, RLS, dua penulisan bersamaan, kegagalan audit dan pencabutan sesi. Periksa risiko identifikasi dari teks bebas dan selisih antarperiode. Jangan aktifkan layanan internal berdasarkan simulasi.

## M14 · Hasil lokal

21 Desember 2026, perubahan M14 berbasis 0b1b367. Linux, Node 24.24.0, pnpm 11.25.0, Chromium 158.0.8127.0, Firefox 162.0.1 dan WebKit 27.2. Seluruh fixture sintetis. 40 tes Vitest, 119 kasus Playwright dan dua tes kalkulator lulus. Worker hanya diperiksa melalui dry-run.

| ID | Bukti yang diukur | Batas dan tindak lanjut |
|---|---|---|
| N01 | Lima kunjungan baru ke /jelajah, lebar 390 px, buka dan tutup Filter. JS awal 85.139 byte gzip. Pada putaran terpisah p75 LCP 188 ms, INP 40 ms, CLS 0,00053. Teks pemuatan yang lebih ringkas menurunkan CLS dari 0,10006. | Tanpa pembatasan jaringan atau CPU. Tim web perlu mengukur p75 lapangan di perangkat pilot. |
| N02 | Satu kelompok 50 pembacaan lokal dengan 10.000 posisi sintetis dan halaman 20 item. p95 78,5 ms, 0 respons 5xx. Urutan bawaan dihitung sekali per snapshot publik. Tes tambahan membandingkan filter, urutan dan kursor. | Tim API perlu menguji 50 klien selama 15 menit dari wilayah pilot, termasuk cold start, timeout dan basis data staging. |
| N03 | axe-core pada sembilan rute di empat lebar. Tidak ada pelanggaran otomatis pada aturan WCAG yang dijalankan. Dialog diuji dengan keyboard. | Tim desain perlu memeriksa pembaca layar, zoom 200%, hasil yang butuh tinjauan manual dan perangkat fisik. |
| N04 | Penolakan lintas pemilik dan kampus di API simulasi, serta isolasi RLS identitas dan profil setelah restore. | Tim backend perlu menguji peran nyata, koneksi independen dan penyimpanan berkas privat. |
| N05 | Satu latihan PGlite mencatat umur snapshot 794 ms dan pemulihan 1.162 ms termasuk verifikasi dua akun setelah penghapusan. | Tim operasi perlu menguji RPO 24 jam dan RTO 4 jam pada layanan tujuan. Waktu lokal tidak memvalidasi jadwal backup. |
| N06 | 100 dari 100 pengingat sintetis tepat waktu dalam simulasi tengah malam WIB, termasuk 10 percobaan ulang setelah 15 detik. | Tim backend perlu mengukur due_at dan created_at pekerja staging, termasuk perubahan zona dan gangguan pengiriman. |
| N07 | Jalur input manual tanpa penyedia eksternal, satu tanda terima unik, satu event dan satu notifikasi untuk pengajuan paralel T15. | Tim backend perlu mengulang dengan dua koneksi nyata dan kegagalan transaksi outbox. |
| N08 | Chromium menjalankan 24 kasus di tiap lebar 320, 390, 768 dan 1440 px. Firefox dan WebKit masing-masing menjalankan 11 kasus inti di 390 px. Satu kasus lab terpisah. | Tim QA perlu menguji Android kelas bawah. WebKit di Linux tidak mewakili seluruh perilaku Safari di iOS. |

Untuk melihat angka N02 dan N05, jalankan `pnpm exec vitest run tests/quality.test.ts packages/db/restore.test.ts --silent=false --reporter=verbose`. Waktu lokal dipengaruhi beban mesin. Persetujuan pilot masih menunggu bukti staging, validasi akses nyata, anggaran dan persetujuan kampus.

## M14.2 · Pengujian PostgreSQL

Jalankan pnpm test untuk seluruh Vitest atau pnpm exec vitest run packages/db/domain.test.ts packages/db/isolation.test.ts packages/db/restore.test.ts untuk fokus database. Fixture menggunakan dua kampus, dua perusahaan, tiga mahasiswa, perekrut aktif dan dicabut, moderator, lima lowongan serta dua versi CV per mahasiswa.

- T01–02 dan N04 memeriksa upgrade identitas lama, prodi lintas kampus, RLS pada 25 tabel, tanpa konteks, pengguna nonaktif dan isolasi pemilik.
- T05–12 memeriksa penghapusan bookmark bersama pengingatnya, status eksternal dan terminal, versi usang, arsip, catatan, privasi, ukuran PDF dan karantina.
- T14–18 memeriksa cakupan penugasan, masa berlaku kemitraan, pengaduan ganda, MFA, konflik kepentingan, proyeksi kandidat dan pencabutan akses. Kegagalan buatan saat menulis outbox membatalkan pengajuan, riwayat dan perubahan jadwal.
- N05 menjalankan latihan pemulihan dengan skema 003. Tes upgrade lain membatalkan 003 pada fixture berisi data, memeriksa identitas lama lalu menerapkan ulang migrasi.
- N07 memakai pnpm test:postgres untuk menjalankan EXPLAIN ANALYZE dan dua sesi PostgreSQL. Penulis pertama menunggu bukti bahwa sesi kedua tertahan pada kunci. Setelah commit, sesi kedua harus gagal pada indeks one_submission. Jumlah lamaran, event, lampiran dan entri outbox harus masing-masing satu.

Pada 21 Desember 2026, skenario tersebut lulus lokal dengan PostgreSQL 17.12 dan PGlite. Pengujian sesi native memakai loopback di port 55432 dengan data sementara dan autentikasi SCRAM. Belum mencakup pooler terkelola, sesi Clerk, storage privat atau penjadwal staging.

## M14.3 · Pengujian adapter akun

Pada 21 Desember 2026, pnpm test lulus 44 kasus termasuk validasi input, sesi tidak sah, flag nonaktif, origin asing, batas badan, waktu dan URL. pnpm test:postgres lulus tiga skenario tambahan melalui Hono dan PostgreSQL 17.12. Klien memakai role nonpemilik dan sertifikat TLS sementara. Hanya verifikasi identitas yang diganti di pengujian.

- F05 menyimpan dan menghapus bookmark berulang pada koneksi berbeda. Draf ditolak dan bookmark akun kedua tetap kosong.
- F06–09 menguji dua POST bersamaan dengan kunci sama, konflik isi, deteksi duplikat, konfirmasi, catatan privat, penolakan lintas pemilik, status, riwayat, pagination dan dua perubahan arsip dengan versi sama. Satu berhasil dan satu menghasilkan 412.
- F06 memeriksa tanggal pengiriman, zona dan batas eksklusif pada akun kedua. Rollback 004 dan penerapan ulang menjaga baris lamaran. Pengujian koneksi bersamaan M14.2 tetap dijalankan.

Belum diuji melalui sesi Clerk nyata, pooler staging atau antarmuka pengguna akun. Pengujian ini tidak mengubah status kesiapan pilot.

## M14.4 · F12, T12 dan N04

Jalankan `pnpm test:postgres` dengan PostgreSQL 17, OpenSSL dan Node 24. Tes HTTP memakai TLS, role runtime, dua identitas sintetis, R2 Miniflare sementara dan pemindai tiruan. Periksa reservasi bersamaan, kunci berbeda payload, revisi unik, batas pemilik, PUT kedua, PDF rusak, hasil negatif, pemindai mati, perubahan byte berukuran sama, dua penukaran tiket, pencabutan saat R2 gagal, penghapusan ulang dan larangan menghapus lampiran aktif.

Sebelum aktivasi ulangi T12 di staging dengan sesi Clerk asli, bucket tanpa akses publik, pemindai terisolasi dan PDF sintetis. Periksa batas 5 MiB di Worker, pembatalan saat jaringan putus, log tanpa tiket, biaya dan pembersihan objek yatim. UI contoh belum menguji integrasi akun.

## M14.5 · T12 dan N04

Jalankan `pnpm test:postgres`. Fixture document_maintenance.sql menguji batas akun, sumber, reset, isolasi role, kedaluwarsa, perlindungan versi lama dan pengulangan setelah masa klaim berakhir. Uji HTTP memeriksa 429, Retry-After, akun kedua pada sumber sama dan penolakan jika hanya X-Forwarded-For tersedia. Miniflare menguji dua tugas bersamaan, penghapusan yang sempat gagal, perlindungan unggahan baru dan pemanggilan ulang. Pastikan rollback 006 dan pemasangan ulang berhasil.

Di staging verifikasi header edge, pemicu terjadwal, dampak NAT, waktu antrean dan biaya. Jangan gunakan dokumen mahasiswa dalam latihan.

## M14.6 · Pemeriksaan gabungan

tests/bridge.test.ts memeriksa kesetaraan byte PDF termasuk byte non-UTF-8 dan nol, JSON Unicode, batas 5 MiB hanya untuk PUT unggahan serta penolakan rute privat tanpa konfigurasi. Uji PostgreSQL memilih port loopback sementara yang sama untuk server dan kedua klien TLS. Uji tetap harus gagal jika cluster tidak bisa dimulai. Periksa log startup sebelum menyimpulkan penyebabnya.

Gunakan hasil workflow main pada SHA terbaru. Keberhasilan satu PR tidak mencakup kombinasi semua migrasi. CI menjalankan tes browser, integrasi PostgreSQL dan dry-run Worker secara berurutan.

## M14.7 dan M14.8

Jalankan pnpm test, pnpm test:postgres dan pnpm test:e2e. Bandingkan katalog PostgreSQL dengan UUID bookmark pada cluster sementara. Uji respons sintetis di browser untuk filter keahlian, nominal, tautan dan tenggat WIB. Pada lebar 320, 390, 768 dan 1440 piksel, buat posisi baru, terbitkan di kampus, lamar dengan persetujuan dan pastikan perekrut belum melihat kandidat. Tugaskan perekrut menggunakan keyboard, periksa kandidat, cabut dan pastikan kandidat menghilang. Periksa konflik versi, MFA dan batas organisasi di tes kontrak. Tes personal-pg mengirim PATCH melalui HTTP dalam proses ke PostgreSQL TLS sementara dengan verifier sintetis. Periksa grant, konflik, versi lama, cabut, akses tanpa MFA dan akun tanpa peran admin.

## M14.9 · Bukti dan batas

Uji pnpm test mencakup lebih dari 1.000 hasil, penanda usang, aktivasi ulang kemitraan, simulasi REST penyimpanan privat dan bentuk envelope Sentry. pnpm test:postgres menguji PostgreSQL TLS sementara dengan identitas sintetis lintas permintaan untuk administrator, mahasiswa dan mitra. pnpm test:e2e menguji pemuatan bertahap, kegagalan halaman kedua, fokus keyboard, penugasan serta hilangnya kandidat ketika akses dicabut. Rute akun diuji dengan intersepsi respons dan sesi sintetis di Playwright saja. Periksa tampilan 320, 390, 768 dan 1440 piksel.

Uji staging terpisah harus mencakup Worker ke database melalui role terbatas, autentikasi, tiket privat dan pemindai asli, pemulihan, aksesibilitas perangkat fisik, 10.000 posisi dengan 50 klien selama 15 menit dan kuota layanan. Uji lokal tidak memenuhi syarat pilot tersebut.

## M18.3 · Pemulihan pilihan dan simpanan

F04–F05, T01/T05. Bangun dengan `VITE_PERSONAL_WORKSPACE_ENABLED=true pnpm build`. Jalankan `MK_WORKSPACE_E2E=1 pnpm test:e2e tests/workspace-account.e2e.ts --project=320 --project=768 --project=1440` lalu kembalikan build default dengan `pnpm build`.

Kasus “pilihan bertahan” memulai sesi tanpa akun ketika katalog gagal. Tautan masuk harus mempertahankan hanya UUID. Setelah sesi sintetis A aktif, tekan Enter pada **Muat ulang lowongan**. Lowongan di luar halaman pertama harus ditemukan lewat parameter `ref`. Simpan sekali, ganti ke B, lalu muat ulang dan kembali ke A. Hanya A melihat simpanannya dan hanya ada satu PUT. Respons API dan sesi disimulasikan sehingga callback Clerk dan isolasi database tetap perlu diuji terpisah.

## M18.2 · Pertahankan lowongan setelah sesi berakhir

Implementasi membangun ulang tautan masuk hanya dari UUID lowongan yang valid: `/ruang-kerja?lowongan=<uuid>` → `/masuk?lowongan=<uuid>` → fallback Clerk kembali ke `/ruang-kerja?lowongan=<uuid>`. Parameter lain dan fragmen sengaja tidak diteruskan. Uji mengirim URL dengan catatan/fragmen sintetis, memicu pergantian sesi, lalu mengaktifkan tautan dengan Enter dan memastikan hanya UUID publik yang bertahan.

Bukti lokal 28 Desember 2026: `VITE_PERSONAL_WORKSPACE_ENABLED=true npm run build` lulus; `MK_WORKSPACE_E2E=1 node_modules/.bin/playwright test tests/workspace-account.e2e.ts --project=320 --project=768` lulus 10/10; `npm test` lulus 88, 1 dilewati; uji utilitas terarah 1/1 (termasuk UUID huruf besar). Review independen tidak menemukan blocker. Implementasi `8d6afe4`, dokumentasi handoff `761fbe6`; branch remote `feat/open-agentic-web` cocok dengan `761fbe6`, PR #24 OPEN. Checks Prelint tercatat `skipping`; bukan bukti green. Belum dideploy atau diuji dengan login Clerk nyata: aplikasi yang diperiksa hanya memiliki instance development, dan Worker akun tidak diuji/deploy. Tanpa klaim callback Clerk eksternal sudah bekerja end-to-end.

## M14.12 · T19 ruang kerja mahasiswa

`tests/workspace.e2e.ts` membuka `/ruang-kerja` pada 320, 390, 768 dan 1440 px. Dengan flag mati, halaman harus menjelaskan bahwa belum ada akun atau pengiriman, menonaktifkan ekspor/penghapusan, mempertahankan tautan simulasi dan tidak membuat permintaan ke endpoint personal. Uji juga fokus keyboard dasar. Halaman ini bukan bukti login, persistensi, Storage, scanner atau pengiriman nyata. Kasus tersebut tetap blocked sampai integrasi dibuka dan harus memakai dua pemilik sintetis serta akses negatif.

## M14.13 · Profil akun dan panduan mahasiswa

`tests/personal-client.test.ts` mencakup sesi hilang, respons rusak, 401/503, pembatalan saat token sedang diperoleh, pergantian pemilik sebelum mutasi, If-Match, konflik tanpa replay otomatis dan modul opsional tidak tersedia.

Untuk UI akun lokal, bangun dengan `VITE_PERSONAL_WORKSPACE_ENABLED=true`, kemudian jalankan `MK_WORKSPACE_E2E=1 pnpm exec playwright test workspace-account`. Pada PowerShell, tetapkan variabel dengan `$env:VITE_PERSONAL_WORKSPACE_ENABLED='true'` sebelum build dan `$env:MK_WORKSPACE_E2E='1'` sebelum tes. Setelah selesai hapus kedua variabel lingkungan dan jalankan `pnpm build` agar flag kembali ke default. Jangan deploy build pengujian ini.

Tes browser menyuntikkan sesi dan respons HTTP sintetis, menguji penyimpanan profil, konflik antarsesi tanpa kehilangan isian, konfirmasi ulang dengan keyboard, logout dan batas lebar halaman. `tests/guide.e2e.ts` menguji FAQ dengan Enter, tautan pencarian dan referensi MagangHub. Chromium memakai 320/390/768/1440 px; Firefox dan WebKit memakai 390 px. Bukti tampilan disimpan di `docs/screens/guide-*.png` dan `docs/screens/profile-*.png`.

Workflow memeriksa build default terlebih dahulu dan menjalankan build berflag aktif terpisah setelah dry-run Worker. Skenario akun sengaja skipped pada build default, bukan dilaporkan lulus. Bukti ini tidak menggantikan pengujian sesi Clerk dan koneksi PostgreSQL nyata.

## M14.10

Jalankan pnpm test:postgres pada klaster sementara. Periksa penolakan CV milik orang lain, replay pengiriman, akses perekrut tanpa penugasan, perubahan status dan riwayat mahasiswa. Tes dokumen memakai PostgreSQL serta respons Storage simulasi untuk tiket unduh sekali pakai dan pengulangan pembersihan. Ulangi dengan PDF sintetis dan pemindai di lingkungan privat sebelum membuka fitur. Untuk banner demo jalankan pnpm build:demo lalu pnpm exec playwright test web.e2e --project=390 --project=1440.

Verifikasi staging HTTPS mencakup 24 posisi unik tanpa draf, pemuatan 18 lalu 6, pencarian SQL dengan empat hasil dan detail Analis Data. Uji otomatis packages/db/catalog.test.ts menjalankan fungsi sebagai anon pada PGlite, menolak tabel dasar, menguji detail dan ref, kegagalan transport serta hilangnya hasil setelah kemitraan ditangguhkan.

## M14.11 · T12 dan perjalanan mahasiswa

1. Jalankan pnpm check. Dari Beranda buka satu posisi dengan Enter lalu kembali dengan Escape. Dari Jelajah buat catatan Persiapan, buat CV contoh langsung di lamaran, muat ulang dan kembali lewat kartu yang sama. Periksa bahwa tidak ada permintaan tulis. Bukti staging tersedia untuk [ponsel](screens/live-catalog-390.png) dan [desktop](screens/live-catalog-1440.png).
2. Jalankan pnpm test:postgres dengan utilitas PostgreSQL termasuk pg_dump, createdb dan pg_restore di PATH. Dua aktor sintetis menguji penolakan lintas akun. Ubah satu byte tanpa mengubah ukuran, pastikan tiket ditolak, pulihkan salinan dan coba tiket lama lalu tiket baru. Respons pemindai 503 menghasilkan blocked. Penghapusan gagal dilanjutkan oleh sweep. Transport REST dan pemindai disimulasikan. Restore database membandingkan ID, pemilik, status, ukuran dan digest, lalu menguji perubahan konten staging dan rollback pada salinan.
3. Hanya di runner privat yang telah diberi SUPABASE_STORAGE_SECRET proyek demo melalui secret manager, jalankan MK_STORAGE_PROBE=synthetic-only pnpm exec vitest run tests/storage-staging.test.ts. Uji ini menulis satu PDF sintetis dengan UUID acak, menolak timpa, membandingkan digest, menghapus objek dan memeriksa ketidakhadirannya. Tanpa opsi tersebut tes dilewati. Jika koneksi terputus saat pembuatan, periksa objek sisa sesuai panduan operasi. Uji ini terpisah dari pemindai dan identitas.
4. Jalankan node tools/check-demo.mjs untuk 12 permintaan serial. Catat median dan maksimum delapan pembacaan katalog, tanpa menyimpulkan kapasitas pilot. Periksa juga SQL, tombol tenggat tujuh hari, dan pengingat pada tampilan ponsel.

## M14.14 · Verifikasi UI/UX lokal

Pada 24 Desember 2026 dijalankan verifikasi frontend lokal dengan data sintetis (`sessionStorage` per tab):

- `npx tsx --test apps/web/src/backup.test.ts apps/web/src/job-media.test.ts apps/web/src/login-validation.test.ts`: 17/17 lulus (round-trip cadangan JSON beserta `coverImage`, penolakan format/tautan tidak aman, gabungkan/ganti semua tanpa duplikat, pengelompokan Kanban, filter dinamis, validasi login).
- `npx vitest run tests/core.test.ts`: 20/20 lulus (termasuk paginasi `nextCursor` untuk 18 lowongan sintetis).
- Pemeriksaan visual dan responsif `playwright-cli` pada `1440×900`, `390×844` dan `320×740`: filter cepat **Berbayar** (18 → 16 lowongan), tampilan **Papan tahap** 6 kolom (aksi cepat `Wawancara` → `Ke Penawaran`), modal **Cadangan**, modal **Pratinjau PDF** (CV v1), dan halaman **Notifikasi**. Nol error konsol dan nol luapan horizontal (`scrollWidth === innerWidth`).
- Build produksi dan lint Biome lulus dengan 0 error (17 peringatan `noDescendingSpecificity` CSS lama). Pengujian ini belum mencakup Clerk backend nyata, PostgreSQL native, scanner PDF produksi atau staging deployment.

## F01–02 · Sesi dan penonaktifan akun (T01–02, N04)

Jalankan `pnpm exec vitest run apps/api/src/session.test.ts`. Dua JWT sintetis bertanda tangan melewati verifikasi API dan kueri profil pada satu sesi PGlite dengan peran `mk_runtime`. Login ulang A mempertahankan ID, perubahan zona A tidak memengaruhi B, perubahan peran ditolak. Versi lama menghasilkan 412 untuk akun aktif, tetapi setelah akun A dinonaktifkan GET dan PATCH harus menghasilkan 403, sedangkan B tetap dapat membaca profilnya. Kunci verifikasi lokal dan koneksi PGlite menggantikan JWKS Clerk serta koneksi PostgreSQL jaringan.

`pnpm exec vitest run tests/personal-client.test.ts` memeriksa bahwa penyedia sesi tidak meneruskan token yang diminta sebelum sesi dinonaktifkan, berpindah A → B → A atau dilepas. Status nonaktif harus memicu `magangkuy:session-changed` meski ID tetap sama.

## F05–07 · Simpanan dan tracker akun

Bangun dengan `VITE_PERSONAL_WORKSPACE_ENABLED=true pnpm build`, lalu jalankan `MK_WORKSPACE_E2E=1 pnpm test:e2e tests/workspace-account.e2e.ts --project=320 --project=768`. Sesi dan API browser sintetis. T05: gagal simpan tidak mengubah daftar, Enter mengulang, simpan tidak membuat lamaran dan lepas tidak menghapus lamaran. T06–07: respons hilang memakai kembali kunci yang sama, perubahan tahap memeriksa versi dan bertahan setelah muat ulang, pergantian sesi membersihkan ringkasan. `tests/personal-client.test.ts` menolak mutasi akun lain dan UUID tidak valid. Ulangi `pnpm test:postgres` untuk memeriksa proyeksi bookmark lewat koneksi PostgreSQL native. Kembalikan build demo tanpa flag.

## M14.17 · Gerbang DevSecOps dan akun lokal

- `python3 tools/check_security.py`: target Worker berbeda, tanpa preview publik, demo tetap terisolasi, binding limiter dan nama berkas sensitif terlacak. Ini bukan pemindaian isi rahasia. `pnpm audit --audit-level=high` mencakup dependensi pembangunan dan runtime.
- `pnpm test:postgres`: T01–02 menggunakan JWT RS256 sintetis dan koneksi TLS native sementara melalui bentuk binding Hyperdrive. Dua ID terpisah, sesi kedaluwarsa, perubahan peran, versi usang dan login ulang. Bandingkan ID pengguna sebelum/sesudah rollback.
- `tests/readiness.test.ts`: N04 uji sumber edge hilang, limiter gagal, 429, larangan lintas situs, header galat, telemetri tanpa sampling. `tests/campus.e2e.ts` memeriksa pembersihan kandidat dan pencarian setelah perubahan sesi.
- `tests/workspace-account.e2e.ts` dengan flag aktif: T09 riwayat, catatan, arsip dan pulihkan tanpa mengubah status. T12 PDF sintetis, pemblokiran dan gagal versi berikutnya. Uji browser tidak membuktikan scanner produksi.

## M14.18 · T01, T02, T08

`pnpm test:postgres` memeriksa identitas terpisah, simpanan idempoten, lamaran aktif dan arsip, penutupan tepat pukul 00.00 WIB, serta batas hari -1, 0, 7 dan 8. `tests/personal.test.ts` menolak dashboard tanpa sesi, flag mati dan parameter pemilik. `tests/workspace-account.e2e.ts` memeriksa angka dan agenda dengan respons sintetis.

Untuk uji interaktif di mesin lokal yang memiliki perangkat PostgreSQL, gunakan `pnpm dev:clerk` dengan `VITE_CLERK_PUBLISHABLE_KEY` instance development dari lingkungan lokal. Skrip membuat klaster sementara di loopback, menerapkan migrasi dan fixture, lalu membuka Vite di `http://127.0.0.1:3000/masuk`. Tidak memakai URL basis data remote. Gunakan dua profil browser dan akun uji, jangan data mahasiswa. Buka ruang kerja, ubah profil A dan simpan lamaran fiktif. Periksa dashboard dan muat ulang; pastikan B tidak melihat data A, lalu kembali ke A. Login Clerk saja belum membuktikan akses API. Hentikan dengan Ctrl+C; data PostgreSQL sementara hilang, akun Clerk tidak dihapus.

## T10 · Ingatkan lagi

Di kotak masuk, buka **Ingatkan lagi** dengan Enter pada notifikasi yang belum dibaca. Batalkan dan periksa status pesan lama. Buka kembali, pilih satu jam lagi dan simpan. Pastikan posisi serta jenis tetap, pesan lama ditandai dibaca dan jadwal baru bertahan setelah muat ulang. Majukan waktu dan pastikan hanya ada satu pesan baru. Uji penolakan jadwal ganda, target nonaktif, pesan yang sudah dibaca dan waktu di luar tenggat di `tests/core.test.ts`.

## T10 · Ekspor pengingat ke kalender

Jalankan `pnpm exec vitest run tests/calendar.test.ts`, lalu `pnpm build` dan `pnpm exec playwright test tests/reminders.e2e.ts --project=320 --project=768 --project=1440`. Dengan data sintetis, pilih pengingat menggunakan Spasi. Saat tidak ada pilihan, tombol unduh harus nonaktif. Unduh satu jadwal tanpa detail lalu dua dengan detail menggunakan Enter. Pastikan isi file sesuai pilihan dan pengingat yang sudah masuk kotak masuk tidak ditawarkan lagi. Escape menutup dialog.

Uji waktu 00.30 WIB yang jatuh pada hari sebelumnya dalam UTC. Periksa pemisah baris CRLF, lipatan hingga 75 byte dan karakter multibita. Untuk uji perangkat, impor file ke kalender kosong dan periksa waktu serta alarm. Hapus salinan setelah selesai.

## T10 · Pengingat akun

`pnpm test:postgres` menjalankan dua koneksi pekerja bersamaan, mengulang pekerjaan, memeriksa satu notifikasi, penggantian ID, rollback saat target pengganti ditolak, isolasi pemilik, penandaan baca berulang dan pembatalan saat arsip. `tests/personal.test.ts` memeriksa isian lampau, pemilik tambahan, kanal dan target tidak sah. `tests/workspace-account.e2e.ts` menggunakan API sintetis, Enter, kontrol waktu WIB dan pemeriksaan lebar layar. Belum menyimulasikan crash proses di tengah transaksi atau mengukur N06 di staging.

## T11 · Privasi

Pengujian lokal API dan PostgreSQL sudah dijalankan pada M14.23, bukan verifikasi ulang lewat browser. Periksa JWT tanpa fva, batas menit 4/5, umur token, pembatalan verifikasi, akun berubah selama dialog, isian asing, kunci ulang dan konflik. Verifikasi isolasi unduhan A/B, kedaluwarsa 10 menit, CSV formula, JSON tanpa rahasia, respons no-store, permintaan penghapusan ganda dan migrasi data lama beserta rollback. Uji keyboard dan lebar ponsel/desktop dengan Clerk development serta data sintetis. Periksa penggunaan memori untuk ekspor besar.

## M14.21–22 · Daftar uji final (hasil terarah di M14.23)

`pnpm test:postgres` memasang sampai 019, memeriksa data lama dan rollback. `tests/personal-pg.test.ts` menambahkan T14 create dengan key yang sama, submit, tolak tinjauan sendiri dan versi usang, persetujuan independen, edit menjadi draft dan pengembalian disertai alasan; T17–18 antrean rahasia, duplikasi, MFA dan kelompok kecil. `packages/db/publishing.test.ts` menambahkan koreksi dan penarikan, konflik versi, lintas kampus dan rollback. Periksa juga penangguhan kemitraan di antara baca dan tulis, dokumen tidak siap, pembatalan pengguna, perubahan sesi, dua pengajuan serentak, akses perekrut setelah pencabutan, serta keyboard dan responsivitas di portal mitra, ruang kerja dan penerbitan. Gunakan data sintetis dan konfigurasi uji, bukan Worker katalog.

## M14.23 · Integrasi draf mitra

Bangun aplikasi dengan `VITE_PERSONAL_WORKSPACE_ENABLED=true VITE_INTERNAL_DEMO_ENABLED=true VITE_CAMPUS_REPORTS_ENABLED=true pnpm build`. Jalankan `MK_INTERNAL_E2E=1 pnpm test:e2e tests/role-portal.e2e.ts tests/campus.e2e.ts --project=320 --project=1440 -g 'F14 draf|account refresh'`. Chromium sintetis 4/4 lulus. Uji PostgreSQL terpisah memeriksa pengajuan, penolakan konflik peran, versi lama, terbit, koreksi dan pengembalian. `pnpm build:demo` mengembalikan aset tanpa flag uji.

## M14.24 · T11–12 dan matriks peramban

- `pnpm test:postgres` menguji dua JWT sintetis bertanda tangan, penolakan ekspor dan penghapusan tanpa bukti baru, daftar tetap kosong, unduhan setelah verifikasi dan isolasi pemilik. Bukti ini bukan login Clerk nyata.
- `pnpm test` memeriksa protokol pemindai tanpa layanan. Dengan clamd pada PATH dan basis resmi terkini, jalankan `CLAMAV_DATABASE=/direktori/basis python3 tools/test_scanner.py`. Alat membuat salinan sementara dengan satu penanda sintetis, menjalankan clamd khusus uji, memeriksa PDF bersih, batas 5 MiB, deteksi dan pemulihan, lalu menghentikan proses. Tidak menggunakan malware atau berkas pengguna.
- Jalankan Playwright pada build standar, lalu bangun dengan tiga flag M14.23. Gunakan `MK_INTERNAL_E2E=1 MK_WORKSPACE_E2E=1 pnpm test:e2e tests/workspace-account.e2e.ts tests/role-portal.e2e.ts tests/campus.e2e.ts`. Skrip CI menjalankan rangkaian privat terpisah. Gambar baru masuk direktori keluaran Playwright, bukan menimpa bukti akademik. Pratinjau HTTP lokal tidak mengubah subresource menjadi HTTPS; header produksi tetap utuh. Hanya tes dua penjadwal yang mengizinkan frame dengan origin sama melalui intersepsi setelah memeriksa kebijakan asli.

## M14.25 · T01–02, T11, N04 melalui Worker lokal

`pnpm test:postgres` membangun bundle Worker utama lewat dry-run dengan direktori aset kosong. `apps/api/src/worker-pg.test.ts` memakai workerd melalui Miniflare tanpa DATABASE_URL cadangan. PostgreSQL sementara menolak koneksi tanpa TLS untuk login API. Dengan CA yang salah katalog harus menjawab 503 tanpa data contoh. Dengan CA sesuai: katalog persisten 200, profil anonim 401, dua sesi A → B → A terisolasi dan tidak disimpan cache, ekspor dengan faktor kedaluwarsa 403, pengajuan ulang identik tetap satu tanda terima, pembacaan lintas akun 404. JWKS dan akun sintetis, bukan sesi Clerk riil. `apps/api/src/session.test.ts` memeriksa URL langsung serta ketidakcocokan host binding.

## M14.26 · T12 dari Worker sampai pemindai

Dengan prasyarat `pnpm test:postgres`, Node 24, clamd dan basis resmi terkini, jalankan `CLAMAV_DATABASE=/direktori/basis python3 tools/test_scanner.py --worker`. Runner menambahkan penanda sintetis hanya pada salinan sementara. Workerd memakai binding PDF_SCANNER lewat soket Unix, R2 emulasi, Hyperdrive lokal, PostgreSQL TLS dan JWT sintetis. Periksa log deteksi `Magangkuy.Test.UNOFFICIAL FOUND`, hasil satu tes bundle dan 15 tes native, restore dan rollback. PDF bersih harus kembali byte demi byte. Akun lain tidak dapat membuat tiket atau menggunakan tiket pemilik; pemilik tetap dapat mengunduh sekali saja. Penanda atau putusnya soket HTTP harus menghasilkan blocked dan menolak tiket. Tanpa `--worker`, pengujian langsung adaptor tetap terpisah.

`pnpm test:postgres` tanpa ClamAV juga memeriksa kegagalan tertutup: binding tidak dipasang menghasilkan 503 dan mesin tidak tersedia di belakang adaptor menghasilkan blocked. Kedua jalur tidak menguji bucket Supabase nyata atau jaringan Cloudflare privat.

## M16 · Finalisasi presentasi akademik

`tests/presentation.e2e.ts` memeriksa delapan slide, lebar layar, keyboard dan lima contoh lamaran pada tab yang sama. Build demo: 18 skenario presentasi, tracker, mitra dan kampus lulus pada 320/1440. PDF delapan halaman tanpa luapan saat cetak. `python3 tools/check_docs.py` memeriksa tautan, cakupan 30 tabel dan 44 relasi.

## M17.1 · Sesi dan galat

`pnpm exec vitest run tests/readiness.test.ts apps/api/src/session.test.ts` mencakup kesalahan token, origin, proksi telemetri, limit, payload terlarang dan redaksi. Sesudah deploy periksa /masuk di desktop dan ponsel, status server pascalogin, penolakan token salah, dan satu event sintetis yang cocok dengan versi Worker di Sentry. Jangan mencatat material autentikasi.

`node tools/check-staging-login.mjs` membuka Chromium dengan konteks baru tanpa masuk, memeriksa lebar 390/1440, fokus Tab, sesi anonim 401, profil dan draf 404, serta mencegat laporan sintetis. Gunakan `CHROMIUM_PATH` bila perlu. Hanya untuk uji ingest terencana, tambahkan `--send-event` agar satu laporan sintetis mencapai Worker. Cocokkan `environment:staging release:<id-versi-Worker-tanpa-tanda-hubung>` di Sentry, bukan hanya status HTTP. Jangan memasukkan identitas atau kredensial ke pengujian ini.

## M17.2 · T01/T05–T09 pada Worker akun

`pnpm test:postgres` menyalin database fixture ke `mk_worker` dalam klaster sementara sebelum menjalankan Worker. Dengan JWT sintetis dan Hyperdrive lokal, B menyimpan lowongan, mencatat lamaran eksternal dan menandainya terkirim. A mendapat 404 untuk riwayat B serta daftar simpanan kosong; tanpa sesi mendapat 401. Token baru B dengan sid berbeda harus mengembalikan bookmark, perubahan status dan hitungan dasbor yang sama. Suite native tetap memakai fixture asal. Ini menguji riwayat lamaran, bukan penempatan atau penilaian akademik.

Uji antarmuka lokal Chromium 320/1440 dengan Clerk development: buka `/ruang-kerja` tanpa sesi, pastikan tidak ada permintaan profil, gunakan fokus keyboard dan Enter pada “Masuk ke akun”, lalu periksa formulir email dan pemberitahuan yang berbeda pada mode demo dan akun. Pemeriksaan build di [operasi](OPERATIONS.md) tidak menggantikan login dua pengguna nyata.

## M17.3 · T01/T05–09 di edge

Dua akun sintetis Clerk development tanpa hak khusus masuk melalui Chromium dalam konteks terpisah. A menyimpan satu lowongan (204), mencatat lamaran eksternal (201), lalu memperbarui status (200). B menerima 404 untuk riwayat A, tanpa bookmark dan tiga hitungan nol. Sesi baru A menemukan kembali riwayat terkirim, bookmark dan hitungan 1/1/1. UI A menampilkan catatan uji, UI B tidak. Formulir pendaftaran via Enter pada 320/1440 tanpa overflow. Tidak ada pengiriman ke perusahaan. Pengujian ini bukan bukti SSO atau OAuth Google end-to-end.

## M17.4 · F14/F16–18

`pnpm test:postgres` menguji JWT terverifikasi pada bundle Worker untuk draf, penugasan, penerbitan dan tinjauan. Uji 403 dengan role salah, MFA berumur 10 menit dan tidak ada membership; token sah dalam lingkupnya memberi 200. Suite native menguji alur draf tanpa fitur pengajuan internal dan pencabutan penugasan. Chromium 320/1440 menguji navigasi keyboard, MFA kedaluwarsa dan pengosongan hasil saat sesi berganti. Pada Worker uji, sesi Clerk biasa mendapat 200 untuk akses miliknya dan pengumuman, 403 untuk lima daftar organisasi, tanpa formulir istimewa. Uji positif dengan akun institusi resmi belum dilakukan.

## Passkey publik

Jalankan `pnpm build:public`, lalu `pnpm exec wrangler d1 migrations apply PERSONAL_DB --local -c wrangler.public.jsonc` dan `pnpm exec wrangler dev --local --infer-origin-from-routes=false -c wrangler.public.jsonc --port 8790`. Gunakan localhost agar RP sesuai. Pada terminal kedua jalankan `node tests/public-passkeys.mjs` dengan Chromium Playwright atau CHROMIUM_PATH. Hanya feed diganti fixture. Gunakan database lokal terisolasi.

Chromium dengan autentikator virtual pada 320, 768 dan 1440 px menguji navigasi keyboard, daftar, simpan, lamaran, tautan perangkat, keluar dan masuk ulang. Uji juga kode bekas, payload salah, isolasi pemilik, catatan, pengingat, konflik dan penghapusan. Di produksi, uji akun sintetis mencakup daftar, simpanan, lamaran, penautan, masuk ulang, isolasi, konflik dan penghapusan. Verifikasi perangkat fisik iOS dan Android serta migrasi lintas domain masih diperlukan.

### Login dengan sandi

Pada server lokal yang sama jalankan `node tests/public-password.mjs` untuk pendaftaran, penolakan kredensial duplikat, sandi salah, penautan tanpa sesi, masuk email maupun nama pengguna, dan pencabutan sesi saat akun dihapus. Dengan Client ID sintetis, periksa URL Google, penolakan token tidak valid dan replay. Uji login Google dengan akun sungguhan memerlukan konfigurasi klien.

Untuk menguji pengalihan dan penolakan token tanpa akun Google, jalankan `pnpm exec wrangler dev --local --infer-origin-from-routes=false -c wrangler.public.jsonc --port 8794 --var GOOGLE_CLIENT_ID:fixture.apps.googleusercontent.com`, lalu `node tests/public-google.mjs`. Uji lokal passkey juga menambahkan sandi pada akun lama dan memeriksa catatan setelah masuk di perangkat baru.

### Verifikasi dan pemulihan F01-P

Gunakan build publik dan migrasi D1 lokal, lalu jalankan `pnpm exec wrangler dev tests/mail-worker.ts --local --infer-origin-from-routes=false -c wrangler.public.jsonc --port 8796` dan `node tests/public-email.mjs`. Worker pengujian hanya menangkap pesan lokal untuk example.invalid. Jangan merilisnya. Periksa bahwa tautan dari pesan dipakai sekali, fragmen dihapus, tujuan salah dan sandi lama ditolak, serta sesi lama berakhir. Tes provider menggunakan kunci lokal dan respons Resend simulasi.

Di produksi, Chromium dengan dua konteks dan simulator Resend menguji daftar, email belum terverifikasi, salah tujuan, salah sandi, verifikasi, replay, reset, pencabutan sesi, login ulang dan penghapusan akun sintetis. Ringkasan manual menghasilkan 200 lalu 429. Ketiga pesan tercatat delivered pada simulator. Katalog diganti data kosong di uji akun agar tidak bergantung pada perekrut. Katalog dan AI diuji terpisah memakai sumber langsung.

## Login uji dan simulasi surat

Jalankan `CHROMIUM_PATH=/usr/bin/chromium node tests/pilot-browser.mjs`. Uji Chromium memeriksa alur surat pada 320 dan 1024 px termasuk navigasi keyboard, tampilan [Clerk](screens/pilot-login.png) pada 390 px dan pengalihan ke Google. Pengujian berhenti sebelum kredensial dimasukkan. Uji penuh perlu persetujuan pemilik akun uji di Google, konfirmasi Lanjutkan, kemudian sinkronisasi simpanan pada perangkat kedua. Periksa bahwa akun tersebut tidak masuk di domain utama.

Dua pengujian tepat setelah rilis mengalami timeout saat menunggu panel surat. Uji ulang setelah aset tersedia lulus pada kedua ukuran. Penyebab timeout belum terkonfirmasi. Kebijakan konten tetap memblokir beacon analitik Cloudflare.

## Penerusan Gmail F01-P

Uji produksi memakai satu aturan literal sementara dengan Gmail tujuan terverifikasi. Resend melaporkan delivered dan D1 mencatat sukses setelah message.forward. Penempatan di Gmail belum dikonfirmasi. Pemetaan dan aturan uji sudah dihapus. Pendaftaran dan akses alamat lintas browser berhasil setelah satu timeout awal, termasuk penolakan 401 dan 403. Uji lokal `tests/public-email.mjs` mencakup OTP tambahan, batas pengiriman, replay dan [panel 320 px](screens/alias-320.png). `tests/public.test.ts` memeriksa subdomain lain, alamat nonaktif, tujuan salah, idempotensi dan konflik dengan API Cloudflare tiruan. Dalam uji produksi, token aktif dan pembacaan aturan zona berhasil. Daftar tujuan akun mengembalikan 403 kode 10000 dari Worker dalam dua uji setelah operator mengonfirmasi Read dan Edit. ID akun Worker cocok dengan pemilik zona. Kueri daftar yang sama berhasil dari konektor admin. Permintaan tercatat, akun uji dihapus dan tidak ada aturan tersisa untuk alias uji. Uji izin ini memakai tujuan yang telah diverifikasi dan data akun sintetis tanpa mengirim pesan tambahan. Alur Gmail pendaftaran, aktivasi, jeda dan penghapusan juga diuji di SQLite dengan API penyedia tiruan.

Uji ulang versi publik `a45ca85f` menghasilkan HTTP 503 dengan kode `DESTINATION_READ_403_10000`. Penghapusan akun uji berhasil dan tidak ada aturan untuk alamat tersebut. Jalankan `node --test tests/routing-readiness.test.mjs` untuk menguji [diagnosis izin](STUDENT-EMAIL.md#diagnosis-izin) dengan respons sintetis. Pengujian memisahkan penolakan akun dari keberhasilan zona dan memastikan galat jaringan serta respons tidak valid tidak membocorkan isi respons.

## N07 · Adapter AI

- `pnpm test:ai` menguji dua endpoint simulasi dan enam tugas. Hasil 12/12 pasangan memilih model, alamat dan bentuk respons yang diharapkan. Dengan jatah satu, dua permintaan bersamaan memicu satu panggilan gagal dan satu penolakan 429. Uji juga mencakup perubahan sumber, pergantian hari, akun lama dan respons yang tidak valid.
- Setelah `pnpm setup:public`, jalankan `pnpm dev:snapshot` lalu `pnpm test:ai:browser` di terminal lain. Chromium pada lebar 320, 768 dan 1440 px lulus navigasi Enter, simulasi kuota habis, akses pendaftaran eksternal, coba lagi, pergantian tab dan pemeriksaan lebar panel.
- [Uji Worker](../tests/ai-worker.mjs) menjalankan bundle di Miniflare dengan tanggal kompatibilitas proyek, D1, cache dan pembatas laju lokal. Dua ringkasan menghasilkan 200 dengan satu panggilan model simulasi. Tugas berbeda menghasilkan 429. [Uji konfigurasi](../tests/check-ai.test.mjs) memeriksa mode dan kelengkapan variabel tanpa menghubungi layanan.
- Simulasi mengukur integrasi. Sebelum mengaktifkan model nyata, gunakan iklan sintetis yang sama untuk tiap model, termasuk contoh tanpa informasi gaji dan contoh berisi instruksi yang harus diabaikan. Bandingkan tugas, syarat dan profil dengan sumber, tolak model jika mengarang syarat, gaji atau tenggat. Catat latensi, token dan biaya per tugas dari penyedia. Pengukuran model nyata masih tertunda.

### OpenRouter Free

`pnpm test:ai` meliputi 23 pemeriksaan. Enam dari enam tugas simulasi memakai endpoint OpenRouter dan model gratis meski variabel generik menunjuk model berbeda. Uji 429 memastikan tidak ada percobaan kedua. Uji lainnya memeriksa kunci khusus, pemisahan pencarian, batas 20 dan harga maksimum nol di Miniflare. Untuk pengujian nyata, catat model yang terpilih dan biaya di Activity karena router dapat memilih model berbeda.

## T05 · Pilah simpanan

Setelah `pnpm build`, jalankan `pnpm test:e2e tests/saved.e2e.ts` dengan Chromium. [Skenario](../tests/saved.e2e.ts) memakai dua simpanan sintetis dan satu catatan persiapan. Pilih kelompok dengan Enter dan Spasi, hapus pencarian kosong, buka dan tutup detail, muat ulang dan lepas bookmark. Pastikan catatan lamaran tetap sama. Simulasikan katalog kosong sesaat lalu pilih **Periksa lagi**. Posisi harus muncul kembali tanpa perlu disimpan ulang. Periksa lebar 320, 390, 768 dan 1440 px.
