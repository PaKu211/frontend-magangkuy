# Magangkuy · Temukan. Lamar. Pantau.

Acuan produk 1.0 · 21 Desember 2026 · Draf untuk tinjauan pemilik. Nomor versi berlaku untuk dokumen. Belum ada persetujuan institusi atau rilis produksi.

**Edisi akademik:** [tur, arsitektur, peran dan tanya jawab](docs/PRESENTASI.md) · [PDF](docs/Magangkuy.pdf) · [skema lengkap](docs/SCHEMA.md).

| Pertanyaan | Dokumen utama |
|---|---|
| Masalah apa yang kita pecahkan dan untuk siapa? | [PRD](docs/PRD.md) |
| Kapan fitur dianggap benar? | [SRS](docs/SRS.md) dan [matriks uji](docs/QA.md) |
| Bagaimana aplikasi dibangun? | [Arsitektur](docs/ARCHITECTURE.md) dan [kontrak HTTP](docs/API.md) |
| Di mana data berada? | [Desain database](docs/DATABASE.md) dan [keputusan Azure](docs/AZURE.md) |
| Bagaimana pengalaman pengguna? | [Design system](DESIGN.md) dan [token CSS](docs/tokens.css) |
| Apa batas akses dan prosedur pemulihan? | [Keamanan dan operasi](docs/OPERATIONS.md) |
| Bagaimana melanjutkan pekerjaan? | [Panduan agen](AGENTS.md), [status](HANDOFF.md), [tahapan](docs/ROADMAP.md) |
| Apa yang perlu diselesaikan sebelum kampus memakai layanan? | [Kesiapan produksi](docs/PRODUCTION-READINESS.md) |
| Bagaimana membaca database dengan bahasa sederhana? | [Panduan database](docs/DATABASE-GUIDE.md) |
| Bagaimana relasi, alur dan akses tiap role? | [Blueprint Mermaid dan matriks izin](docs/PORTAL-BLUEPRINT.md) |
| Bagaimana melanjutkan di komputer lain? | [Panduan pindah perangkat](docs/DEVELOPMENT-TRANSFER.md) |

## Cara meninjau

1. Baca contoh alur pada PRD. Periksa apakah pelacakan mandiri tetap berguna tanpa mitra.
2. Periksa siapa yang berhak melihat catatan dan berkas, serta siapa yang mengubah status resmi.
3. Pilih lingkungan uji setelah memeriksa kelayakan Azure. Periksa biaya setelah subsidi berakhir.
4. Rekam keputusan, tanggal dan alasan dalam HANDOFF. Gunakan perubahan terpisah untuk implementasi.

Repositori akademik memiliki README dan struktur tugas sendiri. Paket ini dapat dipindahkan utuh ke repositori produk. Jangan ikut memindahkan data riset mentah, identitas responden atau konfigurasi lokal.
