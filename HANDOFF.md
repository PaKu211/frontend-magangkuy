# Serah terima · 21 Desember 2026

## Posisi terakhir

Paket spesifikasi 1.0 siap untuk review. Arah produk disetujui pemilik. Detail syarat penerimaan dan kebijakan institusi masih berupa usulan. M0–M2 memiliki rancangan tertulis. Validasi pengguna, pemilihan hosting melalui pengujian dan layar lengkap belum selesai. M3 produk belum dimulai.

Baseline GitHub akademik pada 0c70f8a memuat perubahan tugas login React minggu 9. Prototipe lokal terpisah dalam konteks awal menggunakan React, Vite, Node dan SQLite dengan simulasi mitra. README prototipe mendeskripsikan bookmark, detail, unggah dan status. Keberadaan prototipe tidak membuktikan implementasi produksi. Kode prototipe dan riset mentah tidak termasuk paket dokumen.

## Keputusan yang dipertahankan

- Prioritas awal mahasiswa ITTS, input eksternal manual dan pengingat. Kampus calon pengadopsi. Bahasa Indonesia dan mobile-first.
- React, TypeScript, Vite, Hono dan PostgreSQL. Clerk untuk autentikasi, peran bisnis di DB. Supabase default dev, Azure B1ms kandidat uji. Heroku dan Appwrite tidak diperlukan.
- AI opsional untuk ekstraksi publik dengan konfirmasi. Tanpa AI jalur utama tetap berjalan. Target biaya dev nol selama kuota memadai. Tidak ada akun, kredit atau infrastruktur yang diaktifkan oleh paket ini.
- Tinjauan manual pemilik sebelum integrasi. Branch dokumentasi di repo publik dapat dibaca umum. Jangan masukkan materi privat sedari awal.

## Berikutnya

Mulai FND-01 setelah memeriksa apakah repo produk terpisah sudah tersedia. Lanjut FND-02 untuk membuktikan build lokal dan health check tanpa akun. Secara independen siapkan pengujian lima tugas mahasiswa dan validasi apakah Beranda diperlukan sebagai tab kelima. Untuk data nyata, selesaikan persetujuan privasi, mitra, retensi dan penanggung jawab kampus.

## Teks pembuka untuk agen baru

> Baca AGENTS.md, HANDOFF.md dan MAGANGKUY.md di branch dokumentasi. Periksa kondisi Git yang aktual dan ambil tugas siap berikut di docs/ROADMAP.md. Pertahankan tugas kuliah. Implementasikan irisan terkecil yang dapat diuji, jalankan tes dan perbarui bukti serta langkah berikutnya. Jangan aktifkan layanan berbayar atau menerbitkan data pengguna.

## Format entri lanjutan

Tanggal dan branch · tugas dan ID kebutuhan · perubahan serta alasan · file utama · perintah dan hasil nyata · yang belum diuji · keputusan terbuka beserta pemilik · risiko dan rollback · satu langkah berikut yang bisa langsung dikerjakan. Gunakan SHA commit sebelumnya atau tautan PR agar tidak membuat referensi ke commit yang belum terbentuk.
