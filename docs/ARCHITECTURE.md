# Arsitektur sistem dan rekam keputusan

## Batas sistem

~~~mermaid
flowchart TD
  U[Browser] --> W[React di Cloudflare Static Assets]
  W --> C[Clerk]
  W --> H[Hono API]
  H --> V[Verifikasi sesi dan kebijakan]
  V --> M[Modul domain]
  M --> D[(PostgreSQL)]
  M --> S[Object storage privat]
  M --> A[Adapter impor AI]
  T[Cron] --> J[Pekerja outbox]
  J --> D
  J --> E[Email opsional]
~~~

Browser tidak memegang kredensial istimewa. Konten publik dapat di-cache dengan invalidasi saat listing ditangguhkan. Semua respons personal memakai private, no-store. Jangan memasukkan data privat ke cache service worker. Berkas langsung ke storage hanya lewat izin berumur singkat yang dibuat server.

Shell M14.12 berada di `/ruang-kerja`. Baca API hanya dapat dipanggil bila feature flag web dan penyedia sesi berumur pendek tersedia bersamaan. Flag itu tidak mengubah kebijakan server. Semua data personal tetap disimpan di PostgreSQL dengan identitas aktor yang diverifikasi server. Storage privat tidak boleh dibaca langsung dari browser tanpa tiket akses singkat.

M14.13 menambahkan klien profil tervalidasi dan formulir PATCH di balik flag yang sama. Provider sesi mengirim `magangkuy:session-changed` sebelum mengganti akun; UI membatalkan pekerjaan dan membuang state privat. Setiap penyimpanan memeriksa ID akun aktif menggunakan token yang dipakai untuk PATCH, mempertahankan versi yang ditinjau, dan tidak mengulang mutasi otomatis. Dokumen dan lamaran adalah pembacaan opsional sehingga kegagalan satu layanan tidak mematikan profil.

## ADR-01 · Modular monolith

Satu aplikasi React/TypeScript/Vite dan satu API Hono stateless. Biaya operasi rendah dan transaksi lintas modul tetap sederhana. Pertimbangkan pemisahan hanya jika pengukuran antrean, beban atau kebutuhan isolasi membenarkannya. Halaman publik penting dapat diprarender jika pengindeksan terbukti dibutuhkan. Pertahankan rute privat sebagai aplikasi interaktif.

Struktur target pnpm workspaces, terpisah dari tugas lama.

| Lokasi | Pemilik tanggung jawab |
|---|---|
| apps/web | React Router, TanStack Query untuk data server, formulir dan tampilan. Zustand hanya untuk state lintas layar yang terukur |
| apps/api | Hono, middleware autentikasi, HTTP, cron, composition root |
| packages/domain | Transisi status, waktu, otorisasi, kontrak port. Tanpa SDK cloud |
| packages/contracts | Zod untuk input/output, kode kesalahan dan pembangkitan OpenAPI |
| packages/db | Drizzle, migrasi SQL, repository, transaksi |
| packages/ui | Tailwind, primitive Radix/shadcn, token dan contoh komponen |
| packages/adapters | Clerk, penyimpanan, AI, email dan telemetri |
| tests | Fixture sintetis, kontrak provider, integrasi PostgreSQL dan Playwright |

Dependensi mengarah ke domain. Handler mengurai masukan, menetapkan principal terverifikasi dan memanggil use case. Repository menerjemahkan kueri, presentasi memakai DTO dengan daftar bidang eksplisit. Jangan mengirim baris tabel mentah ke browser.

## ADR-02 · Identitas dan otorisasi

Pembaruan 24 Desember 2026: peran aplikasi memakai klaim `mk_role` dari `user.public_metadata.magangkuy_role`, bukan metadata yang dapat diubah klien. Pilihan ini mempertahankan keanggotaan PostgreSQL sebagai sumber cakupan yang sudah digunakan. Menambah role organisasi Clerk paralel akan membutuhkan pemetaan organisasi dan sinkronisasi pencabutan yang belum ada. Konsekuensi: operator harus menetapkan metadata dan membership database; metadata sendiri tidak memberi akses kampus. Untuk membalik keputusan, tutup penerbitan, hapus klaim dan ganti pemetaan setelah uji isolasi. Tidak ada perubahan stack.

Clerk mengelola sesi. API memverifikasi token menggunakan SDK resmi dengan issuer, expiry dan authorized parties yang sesuai lingkungan. Peta issuer dan sub ke UUID internal secara idempoten. Jangan menggabungkan akun hanya berdasar email. Keanggotaan aktif dan penugasan berasal dari database pada saat tindakan. Admin perlu MFA yang tervalidasi server. Perubahan sensitif meminta autentikasi baru.

Untuk Drizzle gunakan transaksi dengan role terbatas dan konteks lokal sebagaimana [database](DATABASE.md). Integrasi JWT langsung Supabase tersedia, tetapi tidak otomatis memasang klaim pada koneksi SQL. Jangan menggabungkan dua jalur akses tanpa uji kebijakan setara.

## ADR-03 · Data dan jaringan

Default PostgreSQL terkelola Supabase dengan storage privat. Azure Flexible Server menjadi opsi terukur menurut [evaluasi Azure](AZURE.md). Pilih region berdasarkan persetujuan data dan latensi. Uji driver PostgreSQL yang kompatibel dengan Workers melalui pooler atau Hyperdrive, TLS terverifikasi, koneksi per permintaan, transaksi singkat. Periksa prepared statement terhadap mode pooler. Jangan membuka database ke semua alamat untuk mengatasi koneksi. Jika jaringan privat diwajibkan, tempatkan Hono pada runtime Node di jaringan yang diizinkan.

## Pengiriman internal

~~~mermaid
sequenceDiagram
  participant M as Mahasiswa
  participant H as API
  participant D as PostgreSQL
  participant J as Pekerja
  M->>H: Konfirmasi versi CV dan idempotency key
  H->>D: Mulai transaksi dan periksa hak
  H->>D: Kunci posisi, cek waktu dan dokumen
  alt Valid
    H->>D: Simpan lamaran, lampiran, histori, outbox
    D-->>H: Commit
    H-->>M: Nomor lamaran dan versi
    J->>D: Ambil kejadian yang belum dikirim
  else Konflik
    H->>D: Rollback
    H-->>M: Kesalahan yang dapat ditindaklanjuti
  end
~~~

## ADR-04 · Pekerjaan asinkron

Cron memeriksa jadwal setiap menit sesuai dukungan paket. Ambil batch 50 dengan FOR UPDATE SKIP LOCKED, set lease, lalu commit sebelum I/O. Kunci unik kejadian per sumber, versi dan kanal. Baca ulang izin dan pembatalan sebelum kirim. Kirim dengan kunci deduplikasi provider bila ada. Retry setelah 1, 5 dan 30 menit dengan jitter, lalu pindah ke antrean gagal dan beri sinyal operator. Lease kedaluwarsa dapat diklaim ulang. Email memiliki semantik minimal satu kali, jangan menjanjikan tepat sekali. Gunakan tautan kembali ke aplikasi tanpa isi CV.

## ADR-05 · AI terbatas

Port extractListing menerima teks yang telah diminimalkan, locale, anggaran dan timeout 8 detik. Workers AI merupakan kandidat utama. Gemini atau model lain hanya setelah evaluasi syarat data. Jangan beralih provider diam-diam. OCR lokal opsional dimuat saat diperlukan. Tolak berkas pribadi, jangan membuka URL atau menjalankan instruksi dalam sumber. Parser biasa mendahului model. Validasi JSON ketat, cocokkan angka dan tanggal dengan bukti teks, tandai ambiguitas, kembalikan null bila ragu. Hasil edit pengguna diinput melalui F06.

Batas awal lima permintaan per akun per hari UTC ditambah batas global atomik sesuai kuota aktual. Saat kuota tidak diketahui, fitur tetap mati. Simpan jumlah, model, versi parser, latensi dan hasil validasi tanpa isi. Terapkan sakelar penghentian. Tidak ada ranking atau keputusan rekrutmen otomatis.

## Lingkungan dan evolusi

Lokal memakai PostgreSQL sementara, identitas tiruan khusus pengujian dan email sink. Preview memakai fixture berbeda per perubahan. Staging memiliki instance Clerk, bucket dan DB terpisah. Produksi memakai akun institusi dengan penanggung jawab dan MFA. Cegah build produksi memuat adapter demo. Jalankan migrasi expand → backfill → baca versi baru → hapus kolom lama setelah masa rollback. Catat versi API dan schema dalam setiap rilis.

## ADR-06 · Impor lokal M11 · 21 Desember 2026

Autentikasi ditunda dan anggaran provider belum dipastikan. Jalankan aturan label, tanggal dan tautan di browser. Jika pengguna memilih bantuan tambahan, klasifikasikan baris tanpa label dengan multinomial Naive Bayes dari contoh sintetis di local-model.ts. Hanya baris utuh yang lolos ambang selisih skor log 0,65 dan pemeriksaan bentuk boleh mengisi posisi atau perusahaan kosong. Konflik menghasilkan peringatan. Model tidak membuat nilai baru, membuka URL, menyimpan teks atau menghubungi layanan eksternal. Kehadiran beberapa lowongan dalam satu teks dapat menghasilkan pasangan keliru. Gunakan satu pengumuman per impor.

Pilihan lokal menghindari biaya inferensi eksternal dan tetap berfungsi saat layanan akun mati. Kosakata terbatas dan akurasi pada pengumuman nyata belum diketahui. Batas kuota ADR-05 berlaku untuk layanan server. Jangan hubungkan penyedia eksternal tanpa evaluasi privasi, anggaran, validasi keluaran dan uji ulang T13. Untuk rollback lepaskan ImportStart dan rute preview, atau kembali ke M10. Tidak ada perubahan skema.

## ADR-07 · Dokumen privat M14.4 · 21 Desember 2026

Untuk menjaga kepemilikan versi dan mencabut akses, Worker memeriksa sesi pada setiap operasi. PostgreSQL mengatur revisi dan tiket. Binding R2 privat menyimpan PDF dengan syarat objek belum ada. Binding layanan terpisah memindai PDF. URL bucket langsung menyulitkan pemeriksaan ulang sesi. Miniflare hanya dipakai untuk tes lokal.

Setiap transfer memakai memori Worker, operasi R2 dan koneksi DB. Kunci baris dipertahankan selama PUT untuk mencegah balapan dengan penghapusan. Uji kapasitas, biaya, batas waktu dan pemulihan objek yatim sebelum aktivasi. Untuk mengganti penyedia, matikan DOCUMENTS_ENABLED, salin dan cocokkan digest, kemudian ganti adapter DocumentPort. Pertahankan objek lama sampai verifikasi selesai.

## ADR-08 · Pemeliharaan dokumen M14.5 · 21 Desember 2026

Penghitung lokal tiap Worker akan terpisah antarinstans. Gunakan UPSERT PostgreSQL di transaksi pemetaan akun agar kuota dibagi tanpa layanan tambahan. Sumber disimpan sebagai HMAC untuk menghindari penyimpanan IP mentah. Uji kontensi pada jaringan kampus dan pembatasan trafik di edge.

Pisahkan Worker terjadwal dan role database agar API tidak bisa meminta daftar penghapusan lintas pengguna. Dasar penghapusan adalah metadata, status dan relasi lampiran. Pemindaian berdasarkan usia semua objek bucket berisiko menghapus CV aktif. Konsekuensinya, objek tanpa metadata memerlukan pemeriksaan manual. Untuk membalik keputusan, hentikan pemicu, matikan fitur dokumen dan pertahankan antrean sampai pengganti siap.

## ADR-09 · Infrastruktur demo portabel · M14.9

React dan Vite tetap menyusun antarmuka. Hono menerima HTTP di Workers. Seluruh aturan akses berada di backend dan PostgreSQL. Satu skema mk privat menyimpan data aplikasi. Supabase menjadi target hosting demo tanpa memindahkan pengguna ke Supabase Auth. Koneksi langsung PostgreSQL dengan TLS dan Hyperdrive adalah dua pilihan transport. Identitas Clerk tetap ditunda. Fungsi verifikasi harus memeriksa bukti MFA sebelum memberikan kemampuan admin. Frontend tidak berwenang menetapkan peran.

Prioritas penyimpanan demo beralih dari R2 ke Supabase Storage karena aktivasi pembayaran R2 terkendala. PRIVATE_DOCUMENTS tetap mendukung R2. private-storage.ts memilih satu penyedia untuk seluruh lingkungan. Satu versi memiliki satu kunci privat dan satu digest di PostgreSQL. Adaptor Supabase hanya menghubungi origin terkonfigurasi, memeriksa bucket privat dan memakai unggahan tanpa upsert. Biayanya bertambah satu pembacaan metadata bucket per operasi. Jangan melonggarkan karantina ketika pemindai gagal. Jangan mencampur penyedia pada Worker API dan pembersih. Untuk pindah, hentikan penulisan dan pembersihan, salin objek, cocokkan ukuran serta digest, uji unduhan dan pencabutan, lalu alihkan keduanya. Pertahankan sumber sampai rekonsiliasi. Appwrite Storage, Azure Blob dan MinIO masih opsi.

Sentry menerima kode tetap dan metadata rilis melalui transport envelope minimal. Pilihan ini menghindari pengumpulan konteks otomatis, dengan konsekuensi diagnosis lebih terbatas. Catatan audit keputusan tetap di PostgreSQL. Matikan pengiriman dengan sampling nol. Cron, binding pemindai dan waitUntil terikat pada Workers. Migrasi ke VPS memerlukan pemicu terjadwal, pengganti binding, penyimpanan rahasia, penanganan tugas latar dan uji TLS ulang. Jangan memindahkan aturan domain ke pemicu infrastruktur.

## Batas penerapan

Demo memakai data sintetis. Pilot memerlukan persetujuan kampus, kebijakan akses dan retensi, uji pemulihan serta penanggung jawab insiden. Evaluasi Azure, VPS kampus, Cloudflare berbayar atau hibrida berdasarkan biaya operasi termasuk waktu admin, dukungan, lokasi data, backup dan hasil pengujian. Keputusan produksi menunggu bukti pilot.

## ADR-10 · Pemindai privat ClamAV · 25 Desember 2026

F12 membutuhkan hasil positif dalam 10 detik. Menjalankan clamscan per unggahan memuat ulang basis tanda tangan dan melampaui batas tersebut. Pilihan lokal: clamd yang sudah siap, bukan layanan pengunggahan PDF pihak ketiga. `apps/api/scanner.ts` berjalan dengan Node 24 di luar Worker, menerima HTTP lewat soket Unix dan mengirim INSTREAM, bukan path. Tidak ada port TCP atau kredensial bucket. Konsekuensi: perlu host terisolasi, pembaruan basis tanda tangan, jam UTC, kapasitas memori dan penghubung privat dari binding PDF_SCANNER. Cloudflare Worker tidak dapat membuka soket Unix host secara langsung. Untuk rollback, tutup unggahan, lepas binding lalu hentikan adaptor. Jangan mengubah status dokumen terblokir menjadi siap.

## ADR-11 · Jalur PostgreSQL langsung dan Hyperdrive · 25 Desember 2026

Memaksakan TLS driver pada binding Hyperdrive membuat katalog Worker lokal mengembalikan 503: proksi sudah menangani TLS ke origin. Mematikan TLS secara global atau berdasarkan nama host dalam URL saja tidak dapat diterima. `apps/api/src/database.ts` mempertahankan `verify-full` untuk URL langsung. Hanya objek binding dengan fungsi connect serta host virtual `.hyperdrive.local` (lokal) atau 32 digit heksadesimal kecil diikuti `.workers.alt` (edge) yang sesuai dengan connectionString menggunakan transport internal tanpa negosiasi TLS kedua. Tidak ada fallback ke URL langsung bila binding rusak. Login maintenance tetap terpisah.

Proksi bertanggung jawab memverifikasi TLS ke PostgreSQL. Miniflare memakai `sslmode=verify-full` dan CA klaster sementara. Putus sebelum startup bisa mengulang timeout driver; pembukaan koneksi binding dibatasi lima detik hingga parameter server pertama. Batas ini bukan timeout transaksi. Sebelum rilis, buktikan verifikasi origin Cloudflare secara terpisah, cache mati dan pembatasan role. Untuk rollback, hentikan trafik privat dan lepas binding. Gunakan URL langsung hanya pada runtime yang dapat memverifikasi sertifikat basis data. Jangan mengganti dengan TLS opsional.

## ADR-12 · Pemisahan origin akun terverifikasi · 25 Desember 2026

Katalog akademik tidak boleh menerima akses SQL personal. Alih-alih menambah binding di demo atau membatasi domain kampus, Worker `magangkuy-accounts` menjalankan frontend mode `account` dan API sendiri. Sesi ditandatangani Clerk development, dengan `azp` khusus origin akun dan verifikasi email. Hanya ID lowongan yang dibawa lewat tautan; sesi, catatan dan data tab tidak disalin. Konsekuensi: pengguna yang masuk pada demo mungkin perlu masuk kembali di origin akun. Akun dibangun terpisah lewat Wrangler lalu dikemas sesuai Cloudflare Build Output v1 untuk `cf deploy --prebuilt`; tidak ada penambahan dependensi. Pembalikan: nonaktifkan subdomain akun dan kembalikan tautan demo; jangan hapus data.

## ADR-13 · Akun pribadi publik · 29 Desember 2026

Katalog memerlukan sinkronisasi tanpa memberikan hak institusi. Kami memilih WebAuthn lewat SimpleWebAuthn dan D1 khusus pada Worker publik. Clerk dan PostgreSQL akademik tetap terisolasi. Browser tidak memegang token JavaScript atau kredensial database. Tamu tetap memakai sessionStorage. Verifikasi pengguna wajib. Komprominya adalah ketergantungan pada passkey, kebutuhan penautan ulang antarhost dan konflik untuk penulisan bersamaan. Tidak ada pemulihan email. Pemulihan operasional memakai versi katalog sebelumnya dengan D1 dipertahankan.

## ADR-14 · Akses akun lintas domain · 29 Desember 2026

Passkey terikat hostname. Agar pengguna bisa masuk di perangkat lain dengan nama pengguna atau email, Worker mendukung kredensial tambahan yang merujuk ke owners yang sama. Sandi disimpan sebagai hasil PBKDF2-SHA256 dengan salt acak per akun dan 100.000 iterasi sesuai batas WebCrypto Workers. Evaluasi ulang biaya dan kekuatan derivasi bila berpindah runtime. Email belum membuktikan identitas. Google hanya dipercaya melalui ID token terverifikasi, sub menjadi identitas terpisah. Jangan menautkan otomatis berdasarkan email. Rollback mengikuti status produksi.

## ADR-15 · Email transaksional untuk akun pribadi

Worker menggunakan binding Cloudflare atau Resend bila secret Resend dikonfigurasi. Pilihan ini menjaga kunci di server dan menghindari biaya pengiriman ganda. Cloudflare membatasi tujuan pada paket saat ini. Tautan memakai fragmen URL agar token tidak masuk permintaan halaman. Hanya tindakan eksplisit via POST yang mengubah akun. Verifikasi memerlukan sandi saat ini. Pemulihan hanya untuk alamat terverifikasi dan tidak mengungkap keberadaan akun melalui respons. Rollback layanan mengikuti panduan produksi.

## ADR-16 · Identitas eksternal dan layanan sponsor · 29 Desember 2026

Pengguna lama perlu mempertahankan ruang D1 ketika masuk melalui Clerk. Menggabungkan email otomatis dapat memberikan akses ke ruang yang salah. Pilihan yang diambil adalah penautan eksplisit dengan dua bukti baru dan pertukaran token sekali pakai. Autentikasi Clerk dan umur sesi aplikasi terpisah. Konsekuensinya, penutupan sesi Clerk tidak mencabut cookie aplikasi secara otomatis. Untuk kembali ke akses lama, siapkan kredensial alternatif lalu lepaskan konfigurasi Clerk. Pertahankan pemetaan pemilik.

Keenable Fetch dan Search dipanggil Worker agar rahasia dan instruksi tidak berada di browser. Alternatif mengirim profil lengkap menambah risiko privasi. Aplikasi hanya membandingkan kata keterampilan di perangkat sehingga tidak memahami semua sinonim. Cache dan pembatasan laju mengurangi panggilan tetapi tidak menjamin batas biaya global. Gunakan mode off untuk mematikan asisten. Resend memakai kunci khusus domain dan Cloudflare dapat dipilih kembali tanpa pengiriman otomatis kedua. Lihat [operasi](PUBLIC-OPERATIONS.md).

## ADR-17 · Penerusan per alamat · 29 Desember 2026

Pilih aturan literal pada subdomain mahasiswa dan validasi D1 saat pesan diterima. Forward langsung ke Gmail akan tetap aktif setelah penghapusan akun. Catch-all zona melampaui domain yang diminta. Aturan per alamat menggunakan kuota Cloudflare, sehingga pengelola perlu memantau kapasitas dan membersihkan aturan yatim. [Prosedur operasional](STUDENT-EMAIL.md) mencakup pemulihan.
