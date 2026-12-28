# Peran Clerk dan penerbitan kampus

Untuk masalah `invalid_redirect_uri` saat menghubungkan Clerk MCP, baca [serah terima Relay](RELAY-HANDOFF.md). Ini registrasi klien OAuth agen, bukan konfigurasi peran pengguna Magangkuy.

## Konfigurasi yang digunakan

Peran aplikasi disimpan di **public metadata pengguna yang hanya dapat ditulis server/operator**, pada `magangkuy_role`. Jangan memakai `unsafeMetadata` atau menerima role dari formulir profil.

| Nilai | Label | Lingkup database |
|---|---|---|
| `student` | Siswa / mahasiswa | `student` pada kampus terkait; data personal tetap berdasarkan pemilik |
| `campus_admin` | Admin kampus | `campus_admin` aktif pada kampus yang disetujui; publikasi wajib MFA |
| `company` | Perusahaan | `recruiter` aktif pada perusahaan; kandidat hanya lewat assignment |

Klaim sesi: `{"mk_role":"{{user.public_metadata.magangkuy_role}}","mk_verified":"{{user.email_verified}}"}`. Worker akun memerlukan `mk_verified` boolean true di JWT bertanda tangan. Tanpa role pun akun terverifikasi dapat membuka data miliknya. Tidak ada pembatasan domain, pembuatan membership otomatis atau akses perusahaan/admin dari verifikasi email. Instance development sudah dikonfigurasi dengan klaim ini dan opsi authenticator app + backup codes pada 24 Desember 2026. MFA tidak diwajibkan untuk semua siswa; API mewajibkannya untuk akses organisasi admin dan perekrut. Server memeriksa klaim `fva` resmi Clerk: kedua faktor pernah diverifikasi dan faktor kedua berumur kurang dari 10 menit.

Ini **peran aplikasi berbasis metadata**, bukan custom Organization Roles Clerk. Konektor saat ini tidak menyediakan operasi pembuatan katalog custom role; keterbatasan telah dilaporkan. Organizations sudah aktif dengan keanggotaan opsional; pengaturan itu tidak diubah. Jangan menganggap `org:admin` organisasi buatan pengguna sebagai admin kampus.

## Menetapkan akses

Pintu masuk lintas peran adalah `/portal`. Endpoint `/me/access` memakai identitas dan membership database, tidak membutuhkan modul publikasi aktif. Mengganti role Clerk menentukan pengalaman utama; izin objek tetap mengikuti membership dan assignment. Ringkasan lengkap beserta diagram ada di [blueprint portal](PORTAL-BLUEPRINT.md).

1. Pemilik menentukan akun Clerk dan institusi/perusahaan tujuan. Jangan mengangkat akun secara otomatis berdasarkan email, domain atau pendaftar pertama.
2. Operator membaca public metadata lama, lalu menggabungkan hanya field `magangkuy_role` dengan salah satu nilai di atas melalui Dashboard/API server. Pertahankan metadata lainnya.
3. Cocokkan issuer + subject dengan `mk.identities`. Operator database yang berwenang memberi membership sesuai jenis organisasi, dengan persetujuan dan audit; jangan memberi runtime hak tulis ke tabel membership.
4. Admin dan perekrut mendaftarkan MFA melalui menu profil, masuk kembali lalu membuka [portal organisasi](https://magangkuy-accounts.mlar.workers.dev/portal). Jika MFA kedaluwarsa, verifikasi ulang faktor kedua di portal. Role atau membership yang belum disetujui tidak menampilkan formulir.
5. Uji akun siswa, perusahaan, admin kampus lain, tanpa MFA, MFA kedaluwarsa dan membership dicabut sebelum membuka akses. Pencabutan membership database berlaku pada permintaan berikut meskipun token lama belum kedaluwarsa.

Untuk lingkungan uji, satu akun Clerk development sudah menerima klaim `campus_admin` dan memiliki membership aktif pada organisasi sintetis `Kampus Contoh` atas permintaan eksplisit untuk uji. `approved_by` tetap NULL; ini bukan persetujuan institusi atau mandat ITTS. MFA pada akun masih nonaktif. Jangan mengaktifkan membership institusi sebelum approver institusi independen memverifikasi kewenangan serta mencatat persetujuan. Nama Kampus Contoh adalah tenant sintetis, bukan institusi resmi.

## Aktivasi aplikasi

Gunakan database terpisah dengan migrasi sampai `019_partner_drafts.sql`, role runtime nonpemilik tanpa BYPASSRLS, TLS terverifikasi, `DATABASE_URL`/Hyperdrive di secret manager, `AUTH_ENABLED=true`, `CAMPUS_ENABLED=true`, `PARTNER_ENABLED=true`, `CLERK_ISSUER`, `APP_ORIGIN`, serta publishable key frontend yang cocok. Worker `staging.ts` tidak memuat layanan organisasi; endpoint baru berada pada aplikasi API utama, bukan Worker demo tersebut. Uji akses negatif sebelum mengganti entrypoint lingkungan.

`/publikasi` mencakup daftar mitra tanpa akun, pengumuman dan lowongan redirect. API pengumuman terbit dapat dibaca publik; aplikasi akun meminta login. Mitra yang sudah terdaftar dipilih dari daftar; registrasi nama baru tidak otomatis menggabungkan organisasi bernama sama. Isian tetap di halaman ketika permintaan gagal, dan dibuang saat sesi berubah. Tautan lowongan membawa mahasiswa ke formulir mitra; tidak ada pengiriman CV internal.

Admin dapat mengoreksi atau menarik pengumuman dengan alasan audit. Penutupan darurat lowongan dilakukan operator berwenang dengan status `closed` dan audit. Persiapkan backup tabel baru sesuai [database](DATABASE.md).

## Batas produksi

Clerk yang tersambung hanya instance development. Worker akun uji menggunakan Supabase demo sampai migrasi 019. Penetapan admin sintetis di atas belum membuktikan keberhasilan akses dengan MFA di edge. Lihat [status per lingkungan](PRODUCTION-READINESS.md). Instans production memerlukan domain yang ditentukan pemilik dan konfigurasi terpisah. Lulus tes sintetis tidak berarti layanan sudah live atau siap menerima data mahasiswa.
