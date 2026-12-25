# Peran Clerk dan penerbitan kampus

## Konfigurasi yang digunakan

Peran aplikasi disimpan di **public metadata pengguna yang hanya dapat ditulis server/operator**, pada `magangkuy_role`. Jangan memakai `unsafeMetadata` atau menerima role dari formulir profil.

| Nilai | Label | Lingkup database |
|---|---|---|
| `student` | Siswa / mahasiswa | `student` pada kampus terkait; data personal tetap berdasarkan pemilik |
| `campus_admin` | Admin kampus | `campus_admin` aktif pada kampus yang disetujui; publikasi wajib MFA |
| `company` | Perusahaan | `recruiter` aktif pada perusahaan; kandidat hanya lewat assignment |

Klaim sesi: `{"mk_role":"{{user.public_metadata.magangkuy_role}}","mk_verified":"{{user.email_verified}}"}`. Worker akun memerlukan `mk_verified` boolean true di JWT bertanda tangan. Tanpa role pun akun terverifikasi dapat membuka data miliknya. Tidak ada pembatasan domain, pembuatan membership otomatis atau akses perusahaan/admin dari verifikasi email. Instance development sudah dikonfigurasi dengan klaim ini dan opsi authenticator app + backup codes pada 24 Desember 2026. MFA tidak diwajibkan untuk semua siswa; API mewajibkannya untuk penerbitan admin. Server memeriksa klaim `fva` resmi Clerk: kedua faktor pernah diverifikasi dan faktor kedua berumur kurang dari 10 menit.

Ini **peran aplikasi berbasis metadata**, bukan custom Organization Roles Clerk. Konektor saat ini tidak menyediakan operasi pembuatan katalog custom role; keterbatasan telah dilaporkan. Organizations sudah aktif dengan keanggotaan opsional; pengaturan itu tidak diubah. Jangan menganggap `org:admin` organisasi buatan pengguna sebagai admin kampus.

## Menetapkan akses

Pintu masuk lintas peran adalah `/portal`. Endpoint `/me/access` memakai identitas dan membership database, tidak membutuhkan modul publikasi aktif. Mengganti role Clerk menentukan pengalaman utama; izin objek tetap mengikuti membership dan assignment. Ringkasan lengkap beserta diagram ada di [blueprint portal](PORTAL-BLUEPRINT.md).

1. Pemilik menentukan akun Clerk dan institusi/perusahaan tujuan. Jangan mengangkat akun secara otomatis berdasarkan email, domain atau pendaftar pertama.
2. Operator membaca public metadata lama, lalu menggabungkan hanya field `magangkuy_role` dengan salah satu nilai di atas melalui Dashboard/API server. Pertahankan metadata lainnya.
3. Cocokkan issuer + subject dengan `mk.identities`. Operator database yang berwenang memberi membership sesuai jenis organisasi, dengan persetujuan dan audit; jangan memberi runtime hak tulis ke tabel membership.
4. Admin mendaftarkan MFA melalui pengaturan akun, masuk/verifikasi ulang, lalu membuka `/publikasi`. Role atau membership yang belum disetujui tidak menampilkan formulir.
5. Uji akun siswa, perusahaan, admin kampus lain, tanpa MFA, MFA kedaluwarsa dan membership dicabut sebelum membuka akses. Pencabutan membership database berlaku pada permintaan berikut meskipun token lama belum kedaluwarsa.

Akun tertentu belum ditetapkan sebagai admin pada pekerjaan ini karena target akun dan institusinya belum diberikan.

## Aktivasi aplikasi

Gunakan database terpisah dengan migrasi sampai `014_campus_publishing.sql`, role runtime nonpemilik tanpa BYPASSRLS, TLS terverifikasi, `DATABASE_URL`/Hyperdrive di secret manager, `AUTH_ENABLED=true`, `CAMPUS_ENABLED=true`, `CLERK_ISSUER`, `APP_ORIGIN`, serta publishable key frontend yang cocok. Worker `staging.ts` hanya katalog baca; endpoint baru berada pada aplikasi API utama, bukan Worker demo tersebut. Uji akses negatif sebelum mengganti entrypoint lingkungan.

`/publikasi` mencakup daftar mitra tanpa akun, pengumuman dan lowongan redirect. `/pengumuman` dapat dibaca publik. Mitra yang sudah terdaftar dipilih dari daftar; registrasi nama baru tidak otomatis menggabungkan organisasi bernama sama. Isian tetap di halaman ketika permintaan gagal, dan dibuang saat sesi berubah. Tautan lowongan membawa mahasiswa ke formulir mitra; tidak ada pengiriman CV internal.

Saat ini penerbitan adalah tambah-saja. Penarikan darurat pengumuman dilakukan operator database dengan `withdrawn_at`, lowongan dengan status `closed`, disertai audit; UI sunting/penarikan merupakan tindak lanjut sebelum operasional mandiri. Persiapkan backup tabel baru sesuai [database](DATABASE.md).

## Batas produksi

Clerk yang tersambung hanya instance development. Migrasi 014 diterapkan pada Supabase demo. Belum ada deployment baru, uji sesi/MFA nyata atau koneksi tulis Worker ke database. Instans production memerlukan domain yang ditentukan pemilik dan konfigurasi terpisah. Lulus tes sintetis tidak berarti layanan sudah live atau siap menerima data mahasiswa.
