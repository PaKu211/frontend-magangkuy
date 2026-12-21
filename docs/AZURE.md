# ADR-06 · Azure for Students atau Supabase

Status 21 Desember 2026 · Supabase menjadi pilihan awal pengembangan terkelola. Azure Database for PostgreSQL Flexible Server layak diuji sebagai alternatif. Belum ada provisioning, klaim benefit, pengukuran latensi atau persetujuan biaya.

## Temuan yang mengubah pilihan

[Azure for Students](https://azure.microsoft.com/en-us/free/students/) mencantumkan kredit USD 100 dalam 12 bulan dan penawaran bagi pelanggan Azure baru selama 12 bulan berupa PostgreSQL Flexible Server Burstable B1ms 750 jam per bulan, storage 32 GB dan backup storage 32 GB. Satu server yang berjalan 31 hari memerlukan 744 jam. Jangan merencanakan dua server penuh dalam jatah itu. Storage backup adalah kapasitas, bukan jumlah hari retensi. Periksa [ketentuan penawaran](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/) dan tampilan subscription akun. Perpanjangan status mahasiswa tidak otomatis mengulang promosi pelanggan baru.

| Kriteria | Supabase | Azure PostgreSQL |
|---|---|---|
| Pengembangan ringan | Free 500 MB DB dan 1 GB objek, potensi jeda saat tidak aktif | Kapasitas lebih besar bila SKU dan benefit tersedia. B1ms burstable perlu uji beban berkelanjutan |
| Berkas | Storage privat dalam platform | Azure Blob atau storage lain dengan biaya dan akses terpisah. Disk DB bukan kuota CV |
| Clerk | Dukungan third-party auth untuk Data API. Drizzle tetap perlu konteks SQL | API memverifikasi Clerk dan memasang konteks SQL yang sama |
| Jaringan | Uji koneksi pooler dari Worker | Verifikasi firewall, jalur privat, TLS, region dan biaya egress sebelum memilih runtime |
| Setelah subsidi | Pro mulai USD 25/bulan saat pemeriksaan, hitung storage dan overage | Hitung SKU, disk, backup, jaringan, log dan storage dengan kalkulator region aktual |
| Peralihan ke kampus | Pindah ke organisasi institusi dan uji restore | Sediakan langganan institusi yang berwenang. Jangan menyerahkan akun mahasiswa |

Azure SQL Database memakai ekosistem SQL Server. Target tetap PostgreSQL agar migrasi, tipe, kebijakan dan driver konsisten. Hindari menjalankan dua database utama secara bersamaan.

## Percobaan pembanding sebelum memilih

1. Konfirmasi penawaran aktif, jenis subscription, sisa waktu gratis, ketersediaan B1ms, harga region, meter penyimpanan, batas biaya dan pihak yang berwenang. Jangan mengaktifkan pembayaran otomatis. Alert biaya hanya pemberitahuan.
2. Setelah izin provisioning, buat resource group uji terisolasi dengan tanggal kedaluwarsa. Pilih region yang disetujui kampus. Nonaktifkan layanan tambahan yang tidak dievaluasi. Catat estimasi sebelum membuat resource.
3. Pasang migrasi identik dan fixture sintetis. Uji dua pengguna lintas transaksi melalui pooler. Pastikan query tanpa konteks tidak membaca data privat.
4. Jalankan N02 pada keduanya. Ulangi beban 60 menit untuk menilai kredit CPU, koneksi aktif, p95, timeout dan biaya per 1.000 permintaan. Uji pemulihan termasuk berkas dummy.
5. Catat hasil dan biaya setelah benefit pada tabel berikut. Pilih Azure bila penghematan, kapasitas dan kebijakan jaringan mengimbangi biaya operasi tambahan. Jika gagal salah satu syarat keamanan atau kesiapan pengelola, pertahankan lingkungan uji dan tunda produksi.

| Lingkungan | p95 / 5xx | RPO / RTO | Isolasi | Biaya bulanan normal | Keputusan |
|---|---|---|---|---|---|
| Supabase | Belum diuji | Belum diuji | Belum diuji | Belum dihitung | Default dev |
| Azure B1ms | Belum diuji | Belum diuji | Belum diuji | Belum dihitung | Kandidat |

## Rencana keluar dan pemindahan

Mulai 60 hari sebelum benefit berakhir. Pada H−30 siapkan tujuan dan latihan restore. Inventaris versi PostgreSQL, ekstensi, roles, RLS dan bucket. Ekspor skema aplikasi dan data via pg_dump format custom tanpa kepemilikan provider, gunakan saluran terenkripsi. Buat ulang grants, peran minimum dan konfigurasi tujuan. Salin objek terpisah dengan manifest ukuran serta checksum. Jangan menyalin skema internal provider.

Pada perpindahan, hentikan scheduler dan penulisan, buat backup final, restore, cek jumlah per tabel, FK, versi lampiran, akses lintas akun dan outbox. Ubah konfigurasi server, uji baca sebelum membuka tulis. Jika gagal sebelum tulis, arahkan kembali ke sumber. Setelah tulis baru, hentikan mutasi dan rekonsiliasi delta sebelum rollback. Pertahankan sumber read-only menurut kebijakan retensi. Hapus hanya dengan persetujuan.

Rujukan tambahan: [harga Supabase](https://supabase.com/pricing), [backup](https://supabase.com/docs/guides/platform/backups), [Clerk dan Supabase](https://supabase.com/docs/guides/auth/third-party/clerk), [kalkulator Azure](https://azure.microsoft.com/en-us/pricing/calculator/), [Clerk Student](https://clerk.com/github-student-developer-pack). Periksa kembali tarif, penggunaan institusional dan wilayah sebelum pilot.
