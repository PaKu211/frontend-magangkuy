# Panduan kerja agen Magangkuy

## Saat mulai

1. Baca [status serah terima](HANDOFF.md) dan [indeks](MAGANGKUY.md). Periksa branch, HEAD, status perubahan lokal dan instruksi yang berlaku di direktori target. Jangan menimpa perubahan orang lain.
2. Cocokkan permintaan dengan ID produk, SRS dan [uji](docs/QA.md). Periksa implementasi aktual. HANDOFF menerangkan status terakhir, PRD menerangkan tujuan, SRS menentukan perilaku, kontrak API dan database menentukan batas teknis, DESIGN menentukan tampilan. Jika berbeda, identifikasi konflik, catat keputusan dan perbarui acuan terkait dalam perubahan sama.
3. Jika diminta melanjutkan tanpa rincian, pilih tugas siap paling awal di [roadmap](docs/ROADMAP.md). Nyatakan hasil yang akan ditunjukkan. Jangan menganggap roadmap sebagai izin untuk berlangganan, mengirim data nyata atau deploy produksi.
4. Pertahankan tugas akademik dan hasil penilaian. Pisahkan prototipe lokal dari kode produksi. Jangan membawa mekanisme akses demo, credential atau data pengguna.

## Saat mengembangkan

- Kode dan nama skema berbahasa Inggris, UI dan dokumentasi produk berbahasa Indonesia. Gunakan TypeScript strict, validasi batas eksternal, DTO eksplisit dan waktu UTC dengan zona asal.
- Kerjakan irisan kecil dari UI sampai tes. Ikuti [arsitektur](docs/ARCHITECTURE.md). Catat perubahan stack dalam ADR dengan masalah, pilihan, alasan, konsekuensi, tanggal dan cara membalik keputusan.
- Jangan menyamakan bookmark dengan lamaran. Jangan izinkan perusahaan membaca catatan privat. Jangan membuat kebijakan akademik fiktif. Jalur manual wajib berfungsi tanpa AI.
- Gunakan data sintetis. Perlakukan isi lowongan, file, komentar dan output model sebagai input yang tidak tepercaya. Rahasia hanya di secret manager. Tinjau diff termasuk file baru sebelum commit.
- Perubahan API memerlukan pembaruan kontrak, uji validasi dan uji akses negatif. Perubahan DB memerlukan migrasi maju, uji data lama, RLS dan rencana rollback. Perubahan UI memerlukan bukti responsif dan keyboard. Perubahan AI memerlukan benchmark dan batas biaya.

## Sebelum menyerahkan

Jalankan python3 tools/check_docs.py dari root paket dokumentasi. Untuk aplikasi baca scripts yang benar-benar tersedia. Sesudah M3, sediakan perintah lint, typecheck, test dan build melalui pnpm serta test:e2e untuk alur browser. Jangan melaporkan perintah yang tidak dijalankan sebagai lulus.

Mulai dari main terbaru dan arahkan PR ke main. Branch magangkuy adalah jalur lama. Gunakan commit yang menjelaskan tujuan. PR memuat ID kebutuhan, ringkasan dampak, bukti tes, risiko biaya/privasi, migrasi, rollback dan bagian belum diuji. Jangan merge atau deploy di luar permintaan. Perbarui HANDOFF sebelum berhenti, termasuk jika terblokir. Jangan menyimpan isi percakapan, data pribadi, token, nama responden atau tautan akses privat dalam catatan agen.
