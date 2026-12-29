# Kontrak HTTP v1

## Worker publik Magangkuy

Katalog terbuka tanpa sesi. Akun pribadi opsional. Rute akademik dan simulasi mengembalikan 404. Operasi tulis lain ditolak. Kontrak akun dan staging di bawah berlaku pada lingkungan masing-masing.

- `GET /api/v1/health` mengembalikan `{"status":"ok"}`. Periksa katalog terpisah untuk memastikan data tersedia.
- `GET /api/v1/listings` mengembalikan `{persistent:true,items:Job[],nextCursor:null}`. Filter dan pengurutan di browser. Cache sumber 15 menit, cadangan metadata yang sudah divalidasi hingga enam jam per perusahaan jika sumber gagal. Sumber sukses yang kosong menggantikan cadangan lama. Jika semua sumber gagal dan cadangan kosong, respons 503. Tidak ada fallback sintetis.
- `POST /api/v1/listings/{uuid}/{task}` tanpa body atau query memerlukan Origin yang sama dan header `X-Magangkuy-Action: summary`. Nilai task `summary`, `skills`, `application`, `interview` dan `check` menghasilkan `{summary:string}`. Nilai `company` juga memberi `source`. Nilai `discover` memberi `{links:[{url,title}]}` berisi nol hingga lima tautan HTTPS dari papan rekrutmen yang didukung. Tidak ada masukan bebas atau identitas pemohon ke penyedia.
- Cache sukses sampai enam jam per origin, penyedia, tugas dan posisi. Untuk Keenable saat cache kosong berlaku 10 permintaan per menit per IP dan 10 gabungan per lokasi edge. Status 403 untuk bentuk permintaan yang dilarang, 404 bila sumber tidak ditemukan, 405 untuk POST tugas tidak dikenal, 429 saat dibatasi, 503 untuk provider gagal, mode nonaktif atau teks tidak valid. Tautan sumber tetap dapat dibuka.

- Dalam [mode chat kompatibel](AI-PROVIDERS.md), batas per menit berlaku sebelum pemeriksaan sumber dan cache. Kunci cache juga mencakup hash endpoint, model, instruksi dan teks sumber. Untuk `company`, `source` menunjuk iklan resmi yang memuat deskripsi perusahaan. Hanya panggilan model baru memakai jatah D1. Jika habis, Worker memberi 429 dengan `{"error":{"code":"AI_DAILY_LIMIT"}}` hingga 00.00 UTC. Konfigurasi chat atau D1 yang tidak tersedia saat diperlukan menghasilkan 503. Tugas `discover` tetap memakai Keenable.

### Akun pribadi publik

Awalan `/api/v1/account/`. Semua permintaan memakai `X-Magangkuy-Action: account`, tanpa query, respons privat tanpa cache. POST memerlukan Origin yang sama dan `application/json` maksimal 32 KiB kecuali save. Cookie host-only Secure HttpOnly SameSite=Lax.

- GET `state` mengembalikan `{id:null}` untuk tamu atau `{id,username,emailVerified,revision,data:{saved,entries,reminders}}` untuk pemilik sesi. username dapat bernilai null.
- POST `clerk` menerima `{action:"login",token}` atau `{action:"link",token,id}`. RS256, issuer tetap, azp domain utama, sid, waktu, fva faktor pertama di bawah lima menit dan iat kurang dari satu menit diperiksa. Penautan memerlukan sesi pemilik baru maksimal lima menit. Bukti salah menghasilkan 403. Konflik identitas, login saat masih aktif atau replay menghasilkan 409. Respons sukses menetapkan cookie D1 baru. Pendaftaran sandi lokal pada origin dengan Clerk aktif ditolak.
- POST `digest` menerima `{id}`. Hanya email lokal terverifikasi yang diambil dari D1. Isi selalu jumlah simpanan, lamaran termasuk arsip dan URL tetap. Sesi salah 401, belum verifikasi 403, permintaan berikut dalam satu jam 429, kegagalan pengirim 503. Sukses 200 berarti diterima layanan pengirim.
- POST `password` menerima `{action:"login",login,password}` atau `{action:"signup",username,email,password}`. Nama pengguna dan email dinormalisasi ke huruf kecil. Panjang sandi 12–128. Aksi attach memerlukan data signup beserta id dan sesi pemilik maksimal lima menit. Konflik kredensial menghasilkan 409. Berhasil masuk merotasi sesi.
- POST `email` menerima `{action:"request",id}` untuk verifikasi pemilik sesi aktif atau `{action:"forgot",email}` untuk pemulihan. Forgot memberi 202 yang sama untuk alamat valid terdaftar, belum diverifikasi dan tidak dikenal. Pengiriman berlangsung di latar belakang. Request tidak mengembalikan token. Status 503 menandakan verifikasi tidak dapat dikirim. Jeda kirim 90 detik per pemilik dan tujuan.
- POST `email` menerima `{action:"verify",token,password}` dengan sandi saat ini atau `{action:"reset",token,password}` dengan sandi baru. Tautan sekali pakai berlaku 900 detik. Format salah menghasilkan 422, verifikasi gagal atau tautan usang menghasilkan 403. GET state menyertakan emailVerified untuk sesi aktif. Reset mencabut sesi dan kode penautan. Passkey yang terdaftar tetap berlaku.
- POST `options` menerima objek kosong dan mengembalikan `{google:boolean,clerk:string|null}`. POST `google` menerima `{action:"start"}` untuk URL Google atau `{state,credential}` untuk ID token. Tantangan sekali pakai berlaku 10 menit. Worker memeriksa issuer, audience, tanda tangan, waktu, nonce dan email_verified. Tanpa Client ID, akses Google menghasilkan 503.

- POST `start` menerima `{action}` berupa register, login atau link dengan code. Opsi WebAuthn dan cookie tantangan berlaku 180 detik. POST `finish` dengan `{response}` memverifikasi tantangan sekali pakai, asal, RP dan verifikasi pengguna, lalu menerbitkan sesi tujuh hari.
- POST `save` menerima `{id,revision,saved,entries,reminders}` hingga 1.500.000 byte, 500 simpanan, 200 lamaran dan 500 pengingat. Respons berisi revision baru. Sesi menentukan pemilik. Konflik tidak menimpa versi baru.
- POST `pair` dengan `{id}` memberi `{code}` selama lima menit. Kode sebelumnya diganti dan kode dikonsumsi saat link dimulai. POST `delete` dengan `{id}` menghapus akun. Keduanya memerlukan sesi berumur maksimal lima menit. POST `logout` dengan objek JSON mencabut sesi aktif.
- Kegagalan mencakup 400 format, 401 sesi atau pemilik, 403 verifikasi, 409 konflik, 413 ukuran, 422 isi, 429 batas 30 POST per IP per menit per lokasi edge (save terpisah) dan 503 layanan.

## Lingkungan staging dan akun

Pada staging saja, `GET /api/v1/relay/listings` dan `GET /api/v1/relay/listings/:id` memakai kontrak katalog untuk data contoh tetap, `persistent: false`, tanpa akses akun. Batas query seperti katalog (422 bila tidak valid), tulis ditolak (405). Bukan cadangan saat Supabase gagal.

Prefix /api/v1. JSON UTF-8, UUID, RFC 3339 dengan offset. Kecuali GET publik, kirim Authorization Bearer sesi Clerk. Server menetapkan aktor. Reject field asing. Cursor opaque, limit default 20 maksimum 50. Daftar mengembalikan items dan nextCursor nullable. Detail mengembalikan data dan version. Gunakan ETag versi kuat pada resource berversi. PATCH dan transisi mensyaratkan If-Match. POST pembentuk resource mensyaratkan Idempotency-Key acak unik per aksi. Replay identik mengembalikan hasil semula setelah cek ulang izin. Isi berbeda pada key sama menghasilkan 409.

| ID | Operasi relatif | Masukan → hasil |
|---|---|---|
| F01 F02 | GET, PATCH /me | Sesi valid → profil. Patch displayName, timezone, programId, preferences |
| F01 F02 F18 | GET /me/access | `{userId,role,mfa,memberships:[{orgId,role}]}` dari sesi dan database; tanpa profil pribadi lain |
| F03 F04 | GET /listings dan /listings/{id} | q, mode, city, payType, durationWeeks, verified, cursor → kartu atau detail publik |
| F05 | GET /me/bookmarks, PUT dan DELETE /me/bookmarks/{listingId} | Daftar atau keadaan target, mutasi 204 |
| F06 | POST /applications/external | Snapshot posisi, perusahaan, status awal → 201 dan Location |
| F07 F09 | GET /applications, GET dan PATCH /applications/{id} | filter status, archived, kind. Patch archived saja untuk internal |
| F07 F16 | GET dan POST /applications/{id}/events | Riwayat atau toStatus, occurredAt opsional eksternal → versi baru |
| F08 | GET /me/dashboard | counts, overdue, today, upcoming dan zona |
| F09 | POST /applications/{id}/notes, PATCH dan DELETE /notes/{id} | body → catatan pribadi atau 204 |
| F10 | POST /reminders, PATCH dan DELETE /reminders/{id} | applicationId atau listingId, kind, dueAt, zone, channel |
| F10 | GET /notifications, PUT /notifications/{id}/read | Daftar atau tanda baca idempoten |
| F11 | POST /me/privacy-requests, GET /me/privacy-requests/{id} | kind, format → 202, status dan akses sementara setelah otorisasi ulang |
| F12 | POST /documents/uploads, POST /documents/{id}/versions, GET /documents | kind, bytes, mediaType → izin unggah terbatas. Reservasi → quarantine; server memilih objectKey. Hanya pemeriksaan bersih → ready, hasil tidak aman → blocked |
| F12 | POST /document-versions/{id}/access | applicationId jika perekrut → URL privat singkat atau 404 |
| F13 | POST /imports/preview | text, locale → fields, evidence, warnings. Tidak membuat listing |
| F14 | POST /partner/listings, PATCH /partner/listings/{id}, POST /partner/listings/{id}/submit | Payload katalog → draft atau pending |
| F14 F18 | POST /campuses/{id}/reviews | listingId, version, decision, reason → status |
| F15 | POST /applications/internal | listingId, documentVersionIds, consentVersion, confirmed → 201 |
| F16 | GET /partner/listings/{id}/candidates | Hanya profil bersama, id pengajuan, status dan lampiran diizinkan |
| F17 | POST /listings/{id}/reports, PATCH /reports/{id} | category, details atau keputusan moderator → nomor laporan |
| F18 | PATCH /campuses/{id}/memberships/{memberId}, PATCH /campuses/{id}/partnerships/{companyId} | state, reason → status teraudit |
| F18 | GET /campuses/{id}/summary | rentang waktu → hitungan agregat dengan pembatasan kelompok kecil |
| F14 F18 | GET /me/publishing | `{userId,role,mfa,campuses:[{id,name,companies:[{id,name}]}]}`; hanya kampus yang dapat dikelola |
| F14 F18 | POST /campuses/{id}/publications | DTO publikasi di bawah → 201 `{id,version}`; Idempotency-Key UUID wajib |
| F18 | GET /announcements | Publik, maksimal 50 terbaru, `{items:[{id,campus,title,body,publishedAt}]}` |

### DTO penerbitan kampus

`GET /me/access` tidak bergantung pada `CAMPUS_ENABLED`, sehingga portal siswa/perusahaan tetap dapat dibuka ketika penerbitan kampus dimatikan. Memerlukan konfigurasi AUTH dan database seperti `/me`; gagal bila akun tidak aktif. `role` boleh null bila belum ditetapkan; tidak diturunkan dari query/body. Endpoint hanya baca, respons `private, no-store`; membership dari database dibaca ulang setiap permintaan. UI `/portal` menampilkan navigasi berdasarkan peran dan lingkup, tetapi semua operasi tujuan tetap mengotorisasi sendiri.

`packages/contracts/publishing.ts` menjadi sumber validasi. `kind=announcement` memerlukan `title`, `body`, `reason`; `kind=company` memerlukan `name`, `reason`; `kind=listing` memerlukan `title`, `companyId`, `description`, `requirements`, `city`, `mode` (remote/hybrid/onsite), `sourceUrl`, `closesAt` (UTC), `reason`. Judul/nama/kota maksimal 140, isi/deskripsi/syarat 4.000, alasan 600, tautan 2.000 karakter. Body dibatasi 32 KiB; field asing ditolak.

Rute diaktifkan lewat `CAMPUS_ENABLED=true`, koneksi database runtime dan, untuk akun, `AUTH_ENABLED=true`, issuer serta origin yang sesuai. Endpoint tulis juga membutuhkan klaim peran `campus_admin`, MFA terbaru dan keanggotaan aktif pada transaksi database. Tidak bergantung pada flag perekrutan internal. Sesi gagal 401, hak/MFA salah 403, format bukan JSON 415, isian salah 422, konflik idempotensi 409, layanan belum siap 503. Semua respons `private, no-store`. Tidak ada pengulangan mutasi otomatis.

## Contoh pengujian kontrak F06

~~~json
{
  "title": "Frontend Intern",
  "company": "Perusahaan Contoh",
  "sourceUrl": "https://example.org/intern",
  "status": "preparing",
  "closesAt": "2027-01-31T00:00:00+07:00",
  "sourceZone": "Asia/Jakarta",
  "precision": "date"
}
~~~

~~~json
{
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "kind": "external",
    "status": "preparing",
    "submittedAt": null
  },
  "version": 1
}
~~~

Tanggal terakhir pada UI adalah 30 Januari. Mengirim POST events dengan toStatus submitted dan waktu sah membuat versi 2. Dua klien memakai versi 1, hanya satu yang boleh berhasil.

## Kesalahan

### Klien profil dan ruang kerja M14.13

Formulir `/ruang-kerja` menggunakan `GET /me` dan `PATCH /me` untuk `displayName` dan `timezone` saja. `programId` dan `preferences` pada tabel rancangan belum didukung handler aktual. Respons diperiksa dengan `profileResponse`; mutasi mengirim versi yang ditinjau melalui `If-Match`. Sebelum PATCH, klien membaca akun aktif dengan token yang sama dan menolak apabila ID berbeda dari pemilik formulir.

`GET /me` dan `PATCH /me` mengembalikan 403 bila akun sudah dinonaktifkan, termasuk saat versi yang dikirim usang. Hanya akun aktif dengan versi usang menerima 412. Respons 401/403 menutup data privat; 412 mempertahankan isian, membaca versi baru dan meminta keputusan pengguna. Tidak ada replay mutasi otomatis. Permintaan memakai `no-store`, tanpa cookie/referrer dan menolak redirect; batas waktu jaringan 15 detik. Provider sesi wajib mengirim event `magangkuy:session-changed` sebelum pergantian akun atau logout. Halaman membatalkan permintaan, menghapus data tampilan, dan memeriksa ulang saat tab kembali terlihat atau dipulihkan dari cache browser.

Ringkasan internal meminta maksimal 50 item dan menyatakan jika masih ada halaman berikutnya; tautan menuju portal akun menyediakan daftar lengkap. Kegagalan layanan lamaran/dokumen tidak menghalangi profil, kecuali penolakan sesi/akses yang menutup seluruh ruang kerja. Flag web default mati. Header dan flag web tidak menggantikan otorisasi backend.

~~~json
{"error":{"code":"LISTING_CLOSED","message":"Pendaftaran sudah ditutup.","fields":{},"requestId":"example-01"}}
~~~

400 JSON rusak, 401 sesi, 403 peran, 404 objek tak ada atau privat lintas pemilik, 409 konflik bisnis, 412 versi usang, 413 terlalu besar, 415 format salah, 422 validasi bidang, 428 prasyarat versi hilang, 429 kuota dengan Retry-After, 503 layanan terganggu. Jangan membocorkan stack, token atau detail objek lain. Retry otomatis hanya untuk operasi aman atau replay dengan kunci sama. Saat implementasi, hasilkan OpenAPI dari kontrak Zod dan uji contoh ini terhadap handler aktual.

## Implementasi M5 pada katalog simulasi

GET /api/v1/listings menerima q (maksimal 160 karakter), mode, city, field, durationWeeks, payType (paid, unpaid, unknown), verified (true, false), deadline (soon, later, closed, unknown), sort (newest, closing, pay), cursor dan limit 1–50. Ulangi nama parameter untuk OR, gabungkan jenis untuk AND. Pencarian semua kata mencakup keahlian. Lowongan ditutup di akhir hasil. Cursor snapshot menggunakan ID terakhir dari kueri yang sama. Respons items, total, nextCursor dan asOf. GET /api/v1/listings/{id} memberi data dan asOf atau 404. Filter tidak dikenal pada dimensi yang didukung memberi 422.

Demo memuat seluruh snapshot kecil dan memakai fungsi filter bersama di browser dan API. Untuk katalog dinamis pindahkan filter dan paging ke kueri database dengan cursor waktu dan ID. GET, PUT dan DELETE bookmark akun tersedia melalui M14.3 setelah autentikasi. Tombol simulasi tetap memakai sessionStorage. Pada katalog persisten dan build ruang kerja aktif, tautan “Kelola simpanan akun” membuka konfirmasi terpisah di `/ruang-kerja`. Membuka tautan tidak mengirim mutasi. Jangan memasukkan catatan atau data pribadi di URL.

## M6 · Adapter lokal

URL UI /lamaran dan /lamaran/{id} menggunakan snapshot katalog. Tidak ada endpoint mutasi anonim. packages/contracts/tracker.ts mendefinisikan Entry, Stage, Action, transitions, revise dan csv. apps/web/src/tab-store.ts mengelola pemuatan, pemeriksaan versi saat mutasi serta penyimpanan satu tab. ID entri contoh sama dengan ID lowongan sehingga pengulangan tidak menciptakan duplikat. Gunakan ID lamaran mandiri untuk sumber eksternal pada M7.

Tiap peristiwa memiliki seq mulai 1, stage dan at UTC. UI menampilkan WIB. Catatan dan arsip memperbarui versi tanpa menambah peristiwa seleksi. Semua riwayat lokal berlabel Dicatat sendiri. CSV menetralkan awalan formula dan mengecualikan catatan. JSON schema 1 menyertakan isi catatan. Saat autentikasi kembali, gunakan otorisasi pemilik, versi server, reautentikasi ekspor dan transaksi sesuai SRS. Jangan mengunggah data sesi secara otomatis.

## M7 · F06 di browser

Rute /lamaran/baru dan /lamaran/{id}/edit menggunakan Draft dan externalEntry di packages/contracts/tracker.ts. ID eksternal memakai awalan ext- dan UUID mandiri. Entry.external opsional membuat entri M6 tetap terbaca. Tidak ada listing, email, permintaan impor atau POST anonim. Endpoint POST /applications/external tersedia di adapter M14.3.

Posisi dan perusahaan masing-masing 1–140 karakter. Sumber HTTPS opsional maksimal 2.048 karakter tanpa kredensial. Duplikasi diperiksa berdasarkan pasangan posisi dan perusahaan yang dinormalisasi atau URL tanpa fragmen dan parameter pelacakan umum. Pemeriksaan mencakup arsip dan mengecualikan ID yang sedang diedit. Konfirmasi eksplisit mengizinkan entri terpisah.

Zona Asia/Jakarta. Untuk tahap awal submitted, tanggal kirim wajib dan tidak boleh setelah hari ini. Peristiwa dateOnly menyimpan awal hari WIB sebagai penanda UTC dan ditampilkan sebagai tanggal saja. CSV mengosongkan kolom instan kirim untuk dateOnly dan menyediakan tanggal WIB. Tenggat closesAt adalah batas eksklusif awal hari berikutnya dalam UTC atau null. Edit metadata menaikkan versi tanpa menulis ulang peristiwa. Saat migrasi ke akun, ulangi validasi dan otorisasi di server.

## M8 · Agregasi lokal F08

/beranda memanggil dashboard(rows, jobs, saved, now) di packages/contracts/dashboard.ts. `GET /me/dashboard` tersedia untuk akun dengan AUTH dan PERSONAL aktif, tanpa parameter. Hanya identitas terverifikasi menentukan pemilik. Satu kueri mengambil agregat seluruh halaman dan empat perubahan terakhir dengan RLS. Respons `private, no-store`: `counts`, `empty`, `todayDate` (YYYY-MM-DD), `zone` (Asia/Jakarta), `overdue`, `today`, `upcoming`, `recent`. Agenda memuat id, title, company, deadline dan tracked; recent hanya id, title, stage, at. Ditampilkan terpisah di `/ruang-kerja` agar tidak mencampur simulasi `/beranda`. Tidak ada pengiriman data sesi ke API katalog.

- counts.bookmarks menghitung ID tersimpan unik secara mandiri. counts.submitted menghitung lamaran nonarsip dengan peristiwa submitted, termasuk hasil akhir. counts.active adalah bagian dari submitted yang masih memiliki transisi.
- Agenda memakai tanggal akhir pendaftaran katalog atau hari WIB yang memuat closesAt dikurangi satu milidetik. Nomor hari relatif negatif masuk overdue, nol masuk today, 1–7 inklusif masuk upcoming. Tenggat kosong atau lebih jauh tidak tampil. Urutan stabil menurut tanggal, posisi dan ID.
- Satu ID katalog hanya menghasilkan satu tugas. Jika sudah dilacak, hanya entri Persiapan nonarsip yang menghasilkan tugas. Entri eksternal memiliki ID sendiri. recent berisi maksimal empat peristiwa nonarsip terbaru tanpa catatan privat.
- UI memperbarui waktu saat tengah malam WIB, tab kembali terlihat atau jendela mendapat fokus. Untuk produksi gunakan waktu server dan otorisasi pemilik sebelum agregasi.

## M9 · F10 dalam satu tab

Rute /notifikasi memakai packages/contracts/reminders.ts dan apps/web/src/reminder-store.ts. Mode akun menggunakan API terpisah di ruang kerja (M14.19). Tidak ada akses tulis anonim. sessionStorage mk:reminders:v1 menyimpan larik kejadian simulasi.

- Setiap ID kejadian terikat ke satu app:ID atau job:ID. Jenis apply, test, interview dan follow. Waktu dueAt, firedAt dan readAt berupa instan UTC. Zona Asia/Jakarta. Input manual tidak menciptakan pengingat otomatis saat tenggat kosong. Waktu lampau, duplikasi jenis dan waktu untuk target yang sama serta pendaftaran pada atau setelah penutupan ditolak.
- Mengubah jadwal mengganti ID lama dalam satu penulisan. Pembatalan menghapus jadwal yang belum terbit. Saat waktunya tiba, event yang sama menjadi notifikasi dengan firedAt. Pembacaan ulang, penandaan dibaca berulang dan retry tidak membuat kejadian baru.
- Pemeriksaan dilakukan saat data berubah, saat waktu tiba, setidaknya setiap menit selama timer browser berjalan, saat fokus kembali dan saat visibilitas berubah. Kegagalan penyimpanan ketika menerbitkan dicoba kembali sesudah 15 detik. Jika penyimpanan jadwal baru gagal, pengguna harus menyimpan ulang formulir. Jadwal katalog menunggu data katalog sebelum memeriksa tenggat.
- Saat menerbitkan, cek ulang keberadaan target, status dan tenggat. Setelah pendaftaran, pengingat seleksi tetap berjalan hingga dibatalkan, diarsipkan atau mencapai tahap akhir. Penghapusan target membersihkan notifikasi terkait.

Mode akun memakai transaksi dan kunci unik pengguna serta kejadian. Timer browser tidak menjamin N06 untuk tab yang ditangguhkan.

## M10 · F12, dokumen privat dan simulasi

UI /dokumen memanggil generator PDF contoh lokal. Kunci mk:sample-docs:v1 hanya berisi metadata sintetis. Pemeriksaan browser membandingkan seluruh byte dengan keluaran generator setelah validasi ukuran, MIME, ekstensi, awalan dan penutup. Ini tidak menggantikan pemindai malware. Hanya referensi ID, jenis dan revisi yang masuk ke lampiran simulasi katalog. Ekspor JSON memuat referensi tersebut, tanpa PDF.

Rute berikut memakai prefix /api/v1, otorisasi pemilik dan respons private, no-store. Tanpa sesi hasilnya 401. Bila autentikasi atau DocumentPort tidak tersedia, hasilnya 503 dengan token. Adapter M14.4 dibuat per permintaan bila seluruh binding tersedia.

- GET /documents mengembalikan metadata pemilik tanpa objectKey. POST /documents/uploads dan POST /documents/{doc}/versions membutuhkan Idempotency-Key, kind, bytes 1–5242880 dan mediaType application/pdf. Adapter wajib memeriksa kepemilikan sebelum reservasi, mengalokasikan revisi atomik, menangani replay dan menerbitkan URL HTTPS terbatas sekali tulis untuk objek karantina yang tidak bisa ditimpa.
- POST /document-versions/{id}/confirm memakai objectKey dari reservasi server. Ukuran aktual harus cocok. Hanya hasil pindai positif yang menghasilkan ready. Kegagalan scanner menghasilkan blocked. Finalisasi bersyarat mencegah penimpaan hasil lain.
- POST /document-versions/{id}/access hanya untuk pemilik versi ready. GET /document-downloads/{token} memeriksa ulang sesi, pemilik, status dan kedaluwarsa 60 detik. Akses lintas pemilik, versi dicabut atau izin kedaluwarsa menghasilkan 404. Jangan catat token atau URL bertanda tangan di log. Akses perekrut menunggu pengajuan internal dan pemeriksaan penugasan.

Sebelum aktivasi, siapkan pemindai terisolasi, penyamaran URL di log dan persetujuan retensi. Uji kuota dan pembersihan M14.5. Uji ulang T12 dengan layanan staging. Tidak ada jalur unggah anonim atau akses bucket publik.

## F13 · Pratinjau impor M11

UI memanggil extractListing di packages/contracts/imports.ts langsung dalam memori. Tidak ada permintaan HTTP dari panel. Parameter assist bernilai false secara bawaan. Hanya perubahan yang disetujui diteruskan ke formulir F06. Menutup panel membuang teks dan kutipan.

POST /api/v1/imports/preview disiapkan untuk mode akun. Kirim JSON dengan tepat dua properti, text berupa teks publik 1–8.000 unit UTF-16 setelah pemeriksaan isi dan locale berupa id-ID atau en-US. Kedua locale menerima label Indonesia dan Inggris. Format numerik ambigu tetap kosong. Respons 200 private, no-store berisi fields dan evidence dengan delapan kunci title, company, deadline, source, city, mode, duration, pay. Nilai berupa string atau null. Deadline dinormalisasi ke YYYY-MM-DD. warnings berisi pesan per kunci bermasalah dan assisted memuat daftar kunci usulan model. Tidak ada perubahan data lamaran.

Tanpa Bearer atau sesi valid hasilnya 401 saat layanan aktif. Origin berbeda 403, JSON rusak 400, badan lebih dari 50.000 byte 413, tipe salah 415, masukan tidak valid 422, kuota habis 429. Konfigurasi tidak lengkap, kegagalan adapter atau waktu reservasi melebihi 8 detik menghasilkan 503. Klien harus mempertahankan formulir manual.

Aktivasi memerlukan AUTH_ENABLED dan IMPORT_ENABLED bernilai true, issuer dan origin yang sesuai serta adapter ImportBudget yang belum dipasang di entry point. Adapter wajib mereservasi batas akun (5 per hari UTC) dan batas global positif secara atomik serta menghormati pembatalan. Hanya identitas terverifikasi, tanggal UTC, batas dan sinyal diteruskan ke adapter. Rute menjalankan model lokal yang sama setelah reservasi berhasil. Sebelum aktivasi uji konkurensi lintas pekerja dan pastikan log tidak merekam badan permintaan atau respons.

## M12 · F14–16 · Mode akun terkunci

Portal web menggunakan ruang simulasi lokal. Rute Hono di apps/api/src/partner.ts mensyaratkan Bearer, AUTH_ENABLED dan PARTNER_ENABLED bernilai true, issuer, origin serta PartnerPort pengujian atau koneksi PostgreSQL runtime sesuai M14.22. Tanpa token hasilnya 401. Tanpa konfigurasi atau penyimpanan hasilnya 503. Respons privat memakai no-store. Jangan menggunakan data sesi browser sebagai sumber izin.

Semua mutasi memakai JSON hingga 32.000 byte. POST memerlukan Idempotency-Key UUID unik. Selain pembuatan draf, kirim If-Match berisi versi dalam tanda kutip. Untuk pengiriman mahasiswa gunakan versi lowongan yang ditinjau. Untuk perubahan tahap gunakan versi lamaran. Mutasi mengembalikan id, version dan ETag. Pembuatan dan pengiriman menghasilkan 201, mutasi lain 200.

| Operasi di bawah /api/v1 | Isi dan perilaku |
|---|---|
| POST /partner/listings | org dan data; PostgreSQL juga mewajibkan campus. Data memuat title, city, mode, weeks (1–52), pay, description, requirements, deadline (YYYY-MM-DD, akhir hari WIB). Mode Hybrid, Di kantor atau Jarak jauh |
| PATCH /partner/listings/{id} | data lengkap. Ubah menjadi draf baru pada ID yang sama. Tolak saat pending atau closed |
| POST /partner/listings/{id}/submit | Objek kosong. Hanya draf yang belum lewat tenggat dapat masuk pending |
| POST /applications/internal | listingId, documentVersionIds, consentVersion dan confirmed true. Kebijakan sim-1 hanya untuk pengujian. Satu CV wajib, maksimal satu versi siap per jenis |
| GET /partner/listings/{id}/candidates | items berisi id, name, program, version, stage, files (id, kind, revision). Tanpa catatan, arsip, identitas akun, URL unduhan atau riwayat privat |
| POST /applications/{id}/events | toStatus sesuai tabel transisi SRS. Hanya perekrut yang ditugaskan atau mahasiswa pemilik sesuai tahap |
| GET /applications/{id}/events | items berisi at, stage, by. Khusus mahasiswa pemilik pada kampus terkait |

Validasi gagal menghasilkan 422, prasyarat versi hilang 428, versi usang 412, duplikat atau konflik kunci 409. Penugasan hilang menghasilkan 404 pada akses kandidat. Keputusan moderator tersedia sebagai operasi domain review untuk pengujian independen. Endpoint moderasi kampus tetap bagian M13.

PartnerPort.transaction harus memuat identitas aktif dan konteks kampus terbaru, keanggotaan, relasi mitra, penugasan, dokumen milik pemohon dan baris terkait dalam transaksi yang sama. Gunakan waktu database setelah penguncian. Batalkan seluruh perubahan bila callback gagal. Simpan hanya selisih yang sah, gunakan batas unik, RLS dan idempotensi sesuai desain database. Jangan mengekspos Workspace atau menyimpan salinan penuh sebagai respons. Sebelum aktivasi ganti kebijakan simulasi dengan kebijakan resmi berversi dan uji akses berkas privat secara independen.

## M13 · Pengaduan dan moderasi kampus

Semua rute berikut berada di /api/v1. Wajib Bearer, AUTH_ENABLED, PARTNER_ENABLED, CAMPUS_ENABLED, origin dan issuer yang sesuai serta CampusPort. Tanpa adapter, permintaan dengan token menerima 503. Batas badan JSON 4096 byte. Respons privat memakai no-store.

| Operasi | Masukan dan hasil |
|---|---|
| POST /listings/:id/reports | Mahasiswa mengirim category dan details hingga 1000 karakter untuk lowongan terbit mitra terverifikasi. 201 mengembalikan id. Satu pengaduan per akun per lowongan, termasuk setelah selesai. Duplikat mendapat 409. |
| GET /campuses/:campus/queue | Moderator dengan MFA menerima organisasi, lowongan selain draf, pengaduan tanpa kolom pelapor, audit sesuai lingkup dan jumlah pelamar unik. Anggota lain hanya tersedia bagi admin. |
| GET /campuses/:campus/summary | from dan to wajib dalam format YYYY-MM-DD, inklusif UTC berdasarkan waktu submitted. participantCount bernilai null di bawah lima orang. |
| POST /campuses/:campus/reviews | listingId dan decision bernilai published atau returned. |
| PATCH /campuses/:campus/listings/:id | Menutup lowongan. |
| PATCH /reports/:id | Menyelesaikan pengaduan terbuka. |
| PATCH /campuses/:campus/memberships/:id | Admin mengubah state anggota lain menjadi active atau suspended. Peran tidak dapat diubah. |
| PATCH /campuses/:campus/partnerships/:id | Admin menyertakan expected berisi status lama dan status baru verified atau suspended. |

Semua keputusan menyertakan reason sepanjang 1–600 karakter. Selain perubahan kemitraan, versi dikirim melalui If-Match berupa angka dalam tanda kutip. Versi hilang menghasilkan 428, prasyarat usang 412 dan input tidak sah 422. Respons sukses berisi id dan status. Alasan pada lowongan bisa dibaca mitra. Jangan mencantumkan identitas atau menyalin keterangan pelapor.

CampusPort harus memuat sesi, MFA, kewenangan admin, keanggotaan aktif, konflik perusahaan dan waktu dari sumber tepercaya dalam transaksi yang sama dengan keputusan dan audit. Parameter rute hanya memilih sumber daya. Kunci baris dan keunikan pengaduan wajib ditegakkan di penyimpanan sebelum aktivasi. Adapter produksi belum tersedia.

## M14.3 · Adapter akun F05–07 dan F09

Semua jalur berikut menggunakan prefix /api/v1, Bearer dan respons private, no-store. Server memilih pemilik dari issuer dan subject terverifikasi. Flag AUTH_ENABLED dan PERSONAL_ENABLED harus aktif bersama. Origin yang dikirim harus sesuai APP_ORIGIN. Sesi hilang atau tidak sah menghasilkan 401, akun nonaktif 403 dan konfigurasi atau database tidak tersedia 503. Endpoint menolak field tambahan dan parameter kueri berulang.

| Jalur | Perilaku |
|---|---|
| GET /me/bookmarks | items berisi id lowongan, createdAt, title dan company. Dua field terakhir berasal dari `mk.published_catalog` dan bernilai null bila lowongan tidak lagi tersedia; pemilik tetap dapat melepas simpanan. Gunakan UUID PostgreSQL untuk mutasi. |
| PUT atau DELETE /me/bookmarks/{id} | Tanpa badan. Respons 204 berulang. PUT memerlukan lowongan terbit yang dapat dibaca. |
| POST /applications/external | Contoh F06 di atas. Status preparing tanpa submittedAt atau submitted dengan submittedAt tidak di masa depan. sourceUrl opsional HTTPS tanpa kredensial. Tanggal memakai precision date dan batas eksklusif tengah malam WIB. Jika posisi dan perusahaan atau URL sama, gunakan confirmDuplicate=true hanya setelah pengguna setuju. |
| GET /applications | Filter opsional kind, status, archived=true atau false. Tanpa filter arsip, kedua kelompok disertakan. Daftar tidak berisi catatan. |
| GET /applications/{id} | Snapshot, waktu, notes privat, version dan ETag. |
| PATCH /applications/{id} | Badan hanya berisi archived bertipe boolean. Memerlukan If-Match. Tidak mengubah status atau menambah riwayat. |
| GET /applications/{id}/events | Riwayat pemilik menurut seq. Setiap entri berisi fromStatus, toStatus, origin dan occurredAt. |
| POST /applications/{id}/events | toStatus dan occurredAt opsional untuk lamaran eksternal, dengan If-Match. Waktu yang mendahului tahap pengiriman atau tahap seleksi sebelumnya ditolak. Jalur internal tetap memerlukan adapter mitra. |
| POST /applications/{id}/notes | body berisi 1–4.000 karakter. Mengembalikan id dan versi catatan. |
| PATCH atau DELETE /notes/{id} | If-Match memakai versi catatan. PATCH menerima body baru. DELETE tanpa badan mengembalikan 204. Baca ulang detail setelah mutasi untuk mendapatkan versi lamaran terbaru. |

Daftar bookmark dan lamaran memakai limit 1–50, default 20. Teruskan nextCursor ke cursor dengan filter yang sama. Urutan UUID menaik. Kursor null menandakan halaman terakhir.

Setiap POST di atas memerlukan Idempotency-Key berupa UUID. Replay memeriksa kembali pemilik dan mengembalikan tanda terima awal. Mengubah isi atau versi pada kunci yang sama menghasilkan 409. POST pembuatan mengembalikan 201 dengan Location dan ETag. Transisi berhasil mengembalikan 200. Objek asing dan tidak ada menghasilkan 404. If-Match berupa versi dalam tanda kutip. Versi hilang menghasilkan 428 dan versi usang 412. Batas JSON untuk pembuatan eksternal dan catatan adalah 32.000 byte.

Rute personal memeriksa riwayat dan perubahan tahap terlebih dahulu saat aktif. Bila adapter mitra terpasang dan PARTNER_ENABLED aktif, permintaan untuk objek yang tidak ditemukan pada jalur personal diteruskan ke pemeriksaan akses mitra. Tanpa PERSONAL_ENABLED, jalur lama tetap berlaku.

## M14.4 · Implementasi F12

Semua rute M10 memerlukan Bearer aktif, termasuk URL unggah dan unduh. Origin browser harus cocok dengan APP_ORIGIN HTTPS. Adapter memerlukan AUTH_ENABLED=true, DOCUMENTS_ENABLED=true, CLERK_ISSUER, koneksi PostgreSQL melalui TLS, PRIVATE_DOCUMENTS (R2 privat) dan PDF_SCANNER (binding layanan internal). Konfigurasi atau penyimpanan tidak tersedia menghasilkan 503.

1. Reservasi dengan JSON dan Idempotency-Key sepanjang 16–100 karakter alfanumerik, tanda hubung atau garis bawah. Respons 201 berisi version dan uploadUrl. Replay identik selama karantina aktif mengembalikan reservasi yang sama. Perubahan payload atau reservasi kedaluwarsa menghasilkan 409. Untuk versi baru gunakan kunci baru.
2. PUT /api/v1/document-uploads/{id} dengan application/pdf dan byte mentah persis sesuai reservasi dalam 15 menit. Sukses 204, tipe salah 415, ukuran berbeda 422, di atas 5 MiB 413, penulisan ulang 409. URL hanya menunjuk API.
3. Konfirmasi sebelum unggah menghasilkan 409. Server memeriksa ukuran serta penanda awal dan akhir PDF. Pemindai menerima POST /v1/scan berisi PDF melalui binding privat. Hanya HTTP 200 application/json dengan clean bernilai boolean true meloloskan berkas. Kesalahan atau timeout 10 detik memblokir versi. Unggah revisi baru untuk mencoba lagi.
4. Tiket unduh sekali pakai dikonsumsi sebelum pembacaan objek. Minta tiket baru jika transfer gagal. Server memeriksa panjang, SHA-256, status dan masa berlaku sebelum mengirim lampiran.
5. DELETE /api/v1/document-versions/{id} menolak versi terlampir dengan 409 VERSION_PINNED. Akses dan tiket dicabut sebelum menghapus objek. Ulangi DELETE yang menghasilkan 503 sampai berhasil 204. ID milik akun lain menghasilkan 404.

## M14.5 · Kuota dokumen F12

Seluruh rute dokumen M10 memakai kuota bersama setelah autentikasi dan sebelum pemrosesan isi. Nilai awal untuk pengujian adalah 60 permintaan per akun dan 600 per sumber dalam jendela 60 detik sejak permintaan pertama. Permintaan gagal dan replay ikut dihitung. Pemeriksaan akun dijalankan lebih dahulu. Akun yang sudah kehabisan kuota tidak menghabiskan kuota sumber lagi.

Untuk kuota khusus dokumen, saat kuota habis respons 429 memuat kode RATE_LIMITED dan header Retry-After dalam detik. Tunggu sebelum mencoba ulang. Identitas sumber memakai HMAC-SHA-256 dari CF-Connecting-IP dengan DOCUMENT_RATE_SECRET di server. Sumber wajib berasal dari edge tepercaya. Tanpa sumber atau rahasia yang memadai, permintaan terautentikasi gagal dengan 503. X-Forwarded-For diabaikan. Perlindungan trafik anonim tetap diperlukan di edge.

Karantina yang tidak dikonfirmasi selama 23 jam dapat dicabut otomatis. Setelah pencabutan, buat reservasi baru dengan kunci baru. Tidak tersedia endpoint HTTP untuk memicu pembersihan.

## M14.7 · Katalog PostgreSQL

GET /api/v1/listings dan detail UUID menggunakan mk.published_catalog bila CATALOG_ENABLED=true dan koneksi TLS tersedia. Mode ini tidak memerlukan Clerk. Respons menandai persistent, membawa asOf dalam WIB dan menyertakan live per posisi dengan versi, waktu penutupan, status, kanal, URL publik tersaring, rentang dan periode kompensasi. Durasi dapat bernilai null. Filter, pencarian dan urutan sama dengan kontrak F03. Daftar kosong tetap kosong. Kegagalan database menghasilkan 503 tanpa penggantian data contoh. Respons dinamis memakai no-store.

Versi pilot memfilter snapshot maksimal 1.000 lowongan per permintaan dengan halaman hingga 50. Di atas kapasitas ini API menghentikan pemuatan dan mengembalikan 503. Pindahkan seluruh filter dan pengurutan ke SQL sebelum memperbesar kapasitas. UI mengambil semua halaman untuk filter lokal dan perbandingan. Detail HTTP mengambil satu UUID. Penyimpanan pilihan tetap per tab selama mode akun belum tersedia.

## M14.8 · Penugasan perekrut

PATCH /api/v1/campuses/:campus/listings/:id/assignments menerima JSON `{"membershipId":"…","grant":true,"reason":"Rotasi tim"}`. Kirim If-Match berisi versi posisi dalam tanda kutip ganda, misalnya `"3"`. Untuk mencabut gunakan grant false. Alasan wajib 1–600 karakter setelah pemangkasan. Hindari data pribadi. Respons sukses memuat id posisi dan status granted atau revoked. Baca ulang antrean untuk versi baru.

Hanya admin kampus dengan MFA tanpa konflik organisasi yang mendapat daftar staffing. Pemberian akses mensyaratkan posisi terbit dan perekrut aktif pada mitra yang sesuai. Penolakan mencakup 403 untuk akses terlarang, 409 untuk status yang sama, 412 untuk versi lama, 422 untuk input tidak valid dan 428 bila versi tidak ada. Klien tidak dapat mengirim identitas admin. PATCH mendukung CampusPort atau koneksi PostgreSQL TLS tanpa port. Jalur PostgreSQL juga mengembalikan version dan hanya menerima MFA yang dibuktikan verifier server. Verifier memeriksa faktor kedua Clerk. Antrean laporan PostgreSQL tersedia sejak M14.21. Simulasi lokal memakai kontrak bersama tanpa mengirim data ke API.

## M14.9 · Halaman katalog dan sesi portal

Menggantikan batas M14.7. GET /api/v1/listings memakai mk.search_catalog saat mode persisten aktif. Kirim q hingga 160 karakter, sort newest, closing atau pay, filter berulang, limit 1–50 dan cursor UUID. facets berisi opsi global. Cursor usang menghasilkan 422. Mulai ulang dari halaman pertama. Untuk mengisi kembali pilihan lokal, kirim ref berulang hingga 50 UUID sebagai permintaan terpisah. Hanya lowongan yang masih publik dikembalikan. Jangan log parameter permintaan.

GET /api/v1/campuses/:campus/staffing mengembalikan staffing untuk admin ber-MFA. GET /api/v1/partner/assigned mengembalikan items posisi yang ditugaskan. GET /api/v1/partner/listings/:id/candidates memeriksa ulang penugasan pada setiap permintaan dan memberi 404 setelah pencabutan. GET /api/v1/applications tetap dibatasi pemilik. Semua rute privat memerlukan token terverifikasi, konfigurasi asal dan flag modul, serta menolak cache. Respons 5xx memuat X-Request-Id acak.

### Antarmuka akun

Rute /akun/mahasiswa, /akun/mitra, /akun/mitra/{listing} dan /akun/kampus/{campus} memanggil API melalui penyedia sesi asinkron window.magangkuySession yang belum dipasang pada build biasa. Penyedia kelak mengembalikan token berumur pendek di memori. Tidak ada token lewat parameter URL atau penyimpanan tab. Backend memverifikasi sesi secara independen. Akses akun dan data per tab tidak pernah digabungkan. Pembaruan saat tab kembali aktif membuang hasil lama. Pencabutan berlaku pada permintaan baru, tanpa notifikasi push ke layar terbuka.

## M14.10 · Batas layanan

Worker staging memasang GET dan HEAD untuk /api/v1/health dan /api/v1/listings beserta detail. Metode tulis pada API mendapat 405. Katalog tanpa koneksi mendapat 503. Health hanya memeriksa proses.

Pada API lengkap, gunakan AUTH_ENABLED, PARTNER_ENABLED dan INTERNAL_DEMO_ENABLED dengan nilai true, sesi terverifikasi dan koneksi mk_runtime khusus pengujian. POST /api/v1/applications/internal menerima listingId, documentVersionIds, confirmed bernilai true serta consentVersion sim-1. Gunakan If-Match berisi versi lowongan dalam tanda kutip dan Idempotency-Key UUID. Respons 201 memuat id dan version. Untuk POST /api/v1/applications/{id}/events kirim toStatus, versi lamaran dan kunci baru. Keberhasilan memberi 200. Pengulangan identik mengembalikan tanda terima semula selama akses masih sah. Konflik kunci memberi 409 dan versi usang 412. Gunakan GET untuk membaca keadaan terbaru.

Di staging HTTPS, Worker memanggil GET /rest/v1/rpc/magangkuy_demo_catalog tanpa argumen, menolak redirect dan memproses pencarian, ref, filter serta cursor di Worker. Mode ini menghasilkan persistent=true dan selalu membaca data sintetis. Mode fixture menghasilkan persistent=false. Pilihan mode tetap eksplisit saat deploy.

## M14.11 · Korelasi galat staging

Untuk respons 5xx dari API staging, Worker membuat X-Request-Id berupa 32 digit heksadesimal acak. Jika lingkungan tepat staging dan konfigurasi monitor aktif, nilai yang sama menjadi tag request_id pada catalog_failure. ID dari klien tidak dipakai. Kegagalan pengiriman telemetri tidak mengubah status katalog. Rute akun dan dokumen tetap tertutup. Tombol Siapkan lamaran membuat catatan Persiapan di tab dan tidak memanggil endpoint pengajuan.

## M14.12 · Shell ruang kerja mahasiswa

`/ruang-kerja` adalah shell onboarding yang terlihat oleh semua pengunjung. Secara bawaan shell hanya menampilkan bahwa akun, dokumen privat, pengiriman internal, ekspor dan penghapusan belum tersedia. Tombol privasi disabled dan bukan permintaan yang tertunda. Tautan ke ruang contoh tetap jelas menyebut bahwa data berada di tab dan tidak dikirim ke mitra.

Adapter baca UI meminta sesi melalui `window.magangkuySession` hanya bila build diberi `VITE_PERSONAL_WORKSPACE_ENABLED=true`. Sesudah token tersedia, ia membaca `GET /api/v1/applications?kind=internal` dan `GET /api/v1/documents` memakai `no-store`, `redirect:error` dan `no-referrer`. Respons API tidak pernah di-cache lokal. Kemampuan mutasi akun dijelaskan pada bagian M14.16 dan seterusnya. Default flag mati dan staging tetap mati. Flag web bukan pengganti `AUTH_ENABLED`, `PERSONAL_ENABLED`, `DOCUMENTS_ENABLED`, otorisasi database atau sesi Clerk terverifikasi.

Adapter ini belum menghubungkan onboarding profil, pengingat, ekspor/penghapusan, unggah dokumen ataupun pengajuan. Integrasi Storage dan scanner nyata belum diuji. Jangan menyalakan flag sampai UI mempunyai tindakan tulis dengan konfirmasi dan tanda terima jelas, pemulihan akun tersedia, dan T01–12 serta T19 lulus pada adapter layanan yang sesuai.

## N04 · Batas HTTP dan privasi

Worker utama dan demo menolak mutasi bertanda `Sec-Fetch-Site: cross-site` dengan 403 sebelum dispatch. Ini tambahan, bukan pengganti validasi sesi, izin objek, MFA atau Origin. Kedua konfigurasi Worker memuat `API_LIMIT` 120 permintaan per 60 detik per sumber edge, terpisah baca/tulis, kecuali health. Batas bersifat lokal per lokasi Cloudflare, bukan kuota global. Saat binding aktif, sumber hilang atau limiter gagal → 503; batas terlampaui → 429 `Retry-After: 60`. Vite tidak meniru binding ini. API mengirim nosniff, no-referrer, CORP same-origin dan CSP yang menolak pemuatan konten aktif.

F09: ruang kerja membaca detail dan riwayat dengan token sama, menolak versi berbeda. Catatan privat hanya dikirim ke endpoint pemilik. Arsip memakai If-Match, bukan mutasi tahap. F12: UI hanya muncul bila daftar dokumen tersedia, memakai PDF sintetis ≤5 MiB, memeriksa URL reservasi terhadap origin dan UUID versi, PUT relatif tanpa redirect lalu konfirmasi. Hasil tidak pasti memerlukan pemuatan ulang sebelum mencoba kembali.

## M14.19 · F10 pengingat akun

Semua jalur di bawah `/api/v1`, memerlukan Bearer, AUTH dan PERSONAL. `POST /reminders` menerima tepat satu `applicationId` atau `listingId`, `kind` (apply, test, interview, follow), `dueAt` ISO bertanda zona di masa depan, `zone=Asia/Jakarta`, `channel=in_app`. Hanya apply untuk bookmark aktif; pendaftaran sebelum tenggat. Respons 201 `{id}`. `PATCH /reminders/:id` memakai isi lengkap, mengganti ID dalam transaksi, 200 `{id}`. `DELETE /reminders/:id` membatalkan jadwal, 204. Target tidak tersedia atau beda pemilik 404, duplikat 409, format salah atau lampau 422. `GET /notifications` merekonsiliasi hingga 100 jadwal jatuh tempo milik pemanggil, lalu mengembalikan `scheduled` dan `notifications` dengan ID target, tanpa isi catatan. `PUT /notifications/:id/read` tanpa badan, idempoten 204. Tidak ada pengiriman email.

## F11 · Permintaan privasi akun

`POST /me/privacy-requests` memerlukan Bearer, AUTH dan PERSONAL aktif, `Idempotency-Key` UUID dan tepat `{"kind":"erase","confirm":true}` atau `{"kind":"export","format":"csv"}` (atau `json`). Respons 202 `{data}` dan Location. `GET /me/privacy-requests` menampilkan 20 tanda terima terbaru dengan permintaan penghapusan terbuka diutamakan; `GET /me/privacy-requests/:id` hanya untuk pemilik. Data mencakup id, kind, state, format, requestedAt, expiresAt. Penghapusan berstatus pending sampai pemeriksaan retensi, tidak otomatis menghapus akun Clerk atau berkas. Ekspor completed berarti izin unduh siap, bukan salinan tersimpan.

`POST /me/privacy-requests/:id/download` tanpa badan menghasilkan lampiran privat dari snapshot saat unduh selama 10 menit. Permintaan baru dan unduhan memerlukan JWT yang diterbitkan kurang dari 60 detik lalu dengan faktor pertama terverifikasi kurang dari 5 menit. Kode 403 REVERIFICATION_REQUIRED memicu Clerk lalu pemeriksaan ulang pemilik; 404 untuk tanda terima asing, tidak berlaku atau kedaluwarsa. CSV hanya lamaran, sel formula dinetralkan. JSON memuat profil, lamaran, riwayat, simpanan, catatan privat, pengingat, metadata notifikasi dan dokumen sendiri; tidak ada PDF, identitas penyedia, kunci objek atau ID pelaku lain.

## M14.21–22 · F12, F14–18 — jalur PostgreSQL uji

`VITE_INTERNAL_DEMO_ENABLED=true` menampilkan tindakan internal di portal dan ruang kerja. Draf dan tinjauan kampus memerlukan `AUTH_ENABLED`, `PARTNER_ENABLED` dan untuk kampus `CAMPUS_ENABLED`, tanpa mengaktifkan pengajuan internal. `INTERNAL_DEMO_ENABLED` hanya untuk simulasi pengajuan dan perpindahan status resmi. Pengajuan memakai kebijakan uji sim-1 dan berkas siap. Jawaban pemindai dibatasi 1 KiB, JSON tepat `{"clean":true}` untuk hasil bersih. Kredensial pemindai tidak dikirim ke browser.

- `GET /partner/drafts`: `scopes` berisi perusahaan dan kampus terverifikasi; `listings` hanya posisi internal yang ditugaskan dan dibuat lewat 019. POST pembuatan memerlukan org dan campus UUID. PATCH draf/ralat hanya jika tidak ada lamaran. POST submit memakai versi dan kunci idempotensi. Edit posisi terbit menghapus waktu tayang dan mengembalikan posisi ke draft. Data pay berupa deskripsi manfaat; tidak menentukan angka gaji secara otomatis.
- `GET /campuses/{campus}/reviews`: daftar pending untuk admin aktif dengan MFA tanpa konflik. POST pada rute sama menerima listingId, decision (`published` atau `returned`), reason dan If-Match. Keputusan disimpan bersama versi serta audit. Konflik versi 412, status tidak sesuai 409, peran tidak sah 403. Tidak memberi izin verifikasi perusahaan sendiri.
- `VITE_CAMPUS_REPORTS_ENABLED=true`: laporan mahasiswa lewat `POST /listings/{id}/reports`, antrean `GET /campuses/{campus}/queue` tanpa identitas pelapor, resolusi `PATCH /reports/{id}` dengan reason dan If-Match. Ringkasan UTC menghitung pemilik unik lamaran internal, minimal lima orang. Semua operasi admin membutuhkan keanggotaan dan MFA. Penutupan laporan bukan pencabutan posisi.
- `GET /me/publishing` menambahkan announcements untuk admin berwenang. `POST /campuses/{campus}/publications` juga menerima kind correct (id, version, title, body, reason) atau withdraw (id, version, reason), memakai kunci idempotensi dan bukti MFA seperti publikasi baru.

## M14.24 · Kontrak internal F12

Hanya lewat soket privat: `POST /v1/scan` dengan `Content-Type: application/pdf`, tanpa Content-Encoding, Content-Length 1–5242880 dan isi PDF mentah. Tidak menerima nama berkas atau URL. Respons JSON tanpa cache: 200 `{"clean":true}` untuk hasil bersih; 200 `{"clean":false}` untuk deteksi; 404 rute lain, 413 ukuran atau panjang tidak sesuai, 415 format, 422 isi tidak cocok, 503 mesin atau tanda tangan tidak tersedia. Koneksi dapat diputus setelah 9 detik. API menolak jawaban ambigu termasuk kunci clean ganda, data tambahan atau lebih dari 1 KiB. Ini bukan endpoint publik API v1 mahasiswa.

## M17.1 · Login dan telemetri staging

`GET /api/v1/session` hanya untuk pemeriksaan token Clerk development pada origin aplikasi. Server memeriksa tanda tangan JWKS, issuer, azp, masa berlaku dan status sesi. Hasil 200 `{"verified":true}` tanpa identitas; token hilang, tidak valid atau origin salah 401. Tanpa konfigurasi 404. Respons tidak di-cache. Tidak memberikan akses ke profil atau data organisasi. Pemeriksaan JWT bukan pemeriksaan pencabutan sesi secara daring.

`POST /api/v1/events/ui_exception` dan `POST /api/v1/events/ui_rejection` adalah pengecualian terhadap demo baca saja, bukan mutasi data aplikasi. Hanya same-origin, tanpa body maupun query; nama selain dua kode ditolak. Respons 204 bukan jaminan ingest. Galat katalog 5xx dilaporkan server sebagai `catalog_failure`. Pembatasan bersama lima upaya per menit per lokasi edge dan maksimal tiga per pemuatan halaman. Klien tidak boleh mengirim isi galat, URL, email, cookie atau identitas dalam payload. Sampling nol menghentikan pengiriman ke Sentry.

## M17.3 · Origin akun

Pada `https://magangkuy-accounts.mlar.workers.dev`, semua endpoint personal memerlukan JWT Clerk untuk origin itu dan klaim `mk_verified` boolean true, bukan string. Tanpa bukti ini server menjawab 401 sebelum pemetaan identitas. Katalog dan health tetap publik. Email terverifikasi bukan hak kampus/perusahaan. Tidak ada API personal pada origin staging. Dokumen, impor dan aksi organisasi tetap ditutup di Worker akun.

## M17.4 · Otorisasi portal

Pada Worker akun, akses organisasi mensyaratkan email terverifikasi, klaim peran yang cocok, keanggotaan aktif dan MFA kurang dari 10 menit. Tanpa sesi: 401. Peran salah, MFA hilang/kedaluwarsa atau tanpa keanggotaan: 403 untuk daftar organisasi. Daftar kandidat memerlukan penugasan aktif khusus lowongan (404 bila di luar cakupan perekrut). `GET /me/access` tetap tersedia untuk memeriksa lingkup pengguna sendiri dan memulai verifikasi ulang. Tidak ada peningkatan peran lewat API. Endpoint `GET /announcements` hanya memuat pengumuman terbit.

## Worker uji Clerk

Hanya origin HTTPS uji.magangkuy.xyz. Rute akun dibatasi pada state, options, clerk, save, logout dan delete dari kontrak publik. Opsi mengembalikan kunci publik development. Issuer harus berasal dari label tunggal di clerk.accounts.dev yang ditetapkan konfigurasi. Login lokal, email, AI dan akses ke data produksi ditutup. GET /surat hanya menampilkan simulasi tanpa API surat.

## Email magang F01-P

POST `/api/v1/account/alias` memakai sesi, id pemilik dan header akun. Action `status` memberi address dan flag active, confirmed, registered, eligible, pending, automatic, checked tanpa alamat pribadi. `request` dengan gmail dan `confirm` dengan code delapan angka hanya untuk akun terverifikasi yang email utamanya bukan Gmail. `activate` memakai tujuan Gmail terverifikasi yang ditentukan server. `pause` menonaktifkan penerusan. Hasil permintaan aktivasi adalah admin, cloudflare atau active. 401 untuk sesi/pemilik salah, 403 untuk bukti tidak sah, 422 untuk input salah, 429 untuk jeda, 503 untuk gangguan penyedia. Tidak tersedia pada Worker uji.

Kegagalan Cloudflare menghasilkan kode terbatas berupa jenis operasi, HTTP status dan kode numerik penyedia. Isi respons mentah tidak dikirim ke pengguna. Lihat [diagnosis izin](STUDENT-EMAIL.md#diagnosis-izin).
