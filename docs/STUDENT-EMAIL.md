# Email lamaran mahasiswa

**[Coba simulasi gratis](https://uji.magangkuy.xyz/surat)** · [Ponsel](screens/pilot-mail-320.png) · [Desktop](screens/pilot-mail-1024.png)

Aktifkan simulasi penerusan, tekan **Terima contoh undangan**, lalu pilih salah satu balasan. Beralih antara tampilan aplikasi dan webmail untuk melihat percakapan yang sama. Seluruh interaksi memakai data fiktif di memori tab, tanpa login email atau pengiriman. Memuat ulang menghapus percakapan.

**Pilihan tanpa biaya.** Untuk penerusan nyata, prioritaskan [Cloudflare Email Routing](https://developers.cloudflare.com/email-service/platform/pricing/) ke alamat tujuan yang telah diverifikasi. [Batas layanan](https://developers.cloudflare.com/email-service/platform/limits/) saat ditinjau mencakup 200 aturan per domain. Penerusan tidak menyediakan kotak masuk mandiri. Balasan dari Gmail biasa dapat memperlihatkan alamat pribadi. Pengiriman Cloudflare Workers Free terbatas ke tujuan terverifikasi sehingga belum cocok untuk membalas perekrut umum.

[Zoho Mail Free](https://www.zoho.com/mail/zohomail-pricing.html) mencakup maksimal lima akun pada satu domain di pusat data tertentu. [Penerusan otomatis](https://www.zoho.com/mail/help/email-forwarding.html) tidak tersedia untuk pengguna gratis baru. Jangan membuat dua set MX berbeda untuk mencoba menggabungkan layanan. Perlu keputusan penyedia dan akun pengujian yang disetujui sebelum mengaktifkan alamat nyata.

**Tahap layanan nyata.** Belum ada alamat mahasiswa yang diterbitkan. Pengiriman verifikasi dan pemulihan akun dari `auth.magangkuy.xyz` tetap terpisah. Alamat lamaran dapat dipakai di formulir perekrut tanpa mengubah email pribadi untuk pemulihan akun.

## Pengalaman mahasiswa

1. Setelah masuk dan memverifikasi alamat pribadi, mahasiswa membuka **Akun → Email lamaran**. Jika khusus mahasiswa, validasi status mahasiswa secara terpisah. Login Google saja tidak membuktikan afiliasi kampus.
2. Mahasiswa melihat alamat yang tersedia, misalnya `naya.putri@mhs.magangkuy.xyz`, aturan penggunaan, dan masa akses. Pembuatan memerlukan persetujuan karena ada pesan pribadi yang akan diproses penyedia.
3. Mahasiswa menyalin alamat ke CV atau formulir lamaran. Di **Kotak masuk**, ia dapat menerima kode konfirmasi, undangan wawancara dan pesan perekrut. Notifikasi ke email pribadi cukup berbunyi “Ada pesan baru” dengan tautan masuk.
4. Balasan dikirim dari alamat lamaran yang sama dalam percakapan terkait. Untuk tahap pertama, batasi pada balasan ke perekrut. Pengiriman lamaran baru melalui email memerlukan pengendalian spam dan persetujuan terpisah.

## Pilihan layanan

| Pilihan | Bisa menerima | Cara membalas | Pertimbangan |
| --- | --- | --- | --- |
| [Cloudflare Email Routing](https://developers.cloudflare.com/email-service/get-started/route-emails/) | Diteruskan ke alamat yang sudah diverifikasi | Dari email pribadi jika pengiriman alias belum dikonfigurasi | Cocok untuk penerusan saja. Verifikasi alamat tujuan dan batasi perubahan tujuan. |
| [Resend Inboxes](https://resend.com/docs/dashboard/inboxes/introduction) | Percakapan di penyedia melalui API | Melalui aplikasi dari alamat yang sama | Kandidat untuk uji terbatas. Pastikan kuota, biaya, retensi dan izin penggunaan untuk pengguna akhir. |
| Layanan kotak masuk terkelola seperti Google Workspace atau Zoho Mail | Kotak masuk mandiri | Webmail atau klien yang didukung | Pilih jika perlu login email terpisah. Tinjau lisensi per pengguna dan kebutuhan administrasi. |

## Rencana uji terbatas

- Pakai satu penyedia penerima untuk `mhs.magangkuy.xyz`. Pasang record MX dan autentikasi SPF, DKIM serta DMARC sesuai instruksi penyedia. Uji penerimaan sebelum mengumumkan alamat. Jangan mengganti MX domain induk, DNS Clerk, atau record Resend akun.
- Pisahkan izin layanan kotak masuk dari kunci pengiriman transaksional. Gunakan proyek terisolasi bila kunci penyedia memberi akses luas. Konfirmasi paket mendukung domain tambahan dan jumlah kotak masuk yang dibutuhkan sebelum pengadaan.
- Simpan pemetaan D1 antara ID pemilik internal, alamat kanonis unik, ID kotak masuk unik dan status. Reservasi alamat secara atomik sebelum memanggil penyedia. Tangani pengulangan tanpa membuat dua kotak masuk. Blokir nama sistem seperti admin, postmaster, support, abuse dan nama yang menyerupai institusi.
- Pada setiap operasi, ambil pemilik dari sesi server. Pastikan percakapan dan lampiran berada di kotak masuk milik pengguna tersebut. Server menetapkan From, penerima balasan dan thread. Jangan memercayai ID yang diberikan browser. Terapkan batas pengiriman dan mekanisme pelaporan.
- Validasi tanda tangan webhook, waktu dan ID peristiwa sebelum memproses notifikasi. Hindari penyalinan isi pesan ke D1. Jangan masukkan isi pesan, OTP atau lampiran ke log, analitik atau Keenable. Tampilkan teks aman tanpa gambar pelacak. Tahan lampiran sampai pemeriksaan keamanan selesai.
- Tentukan retensi, akses setelah lulus, ekspor dan pemberitahuan sebelum penutupan. Ingatkan pengguna untuk mengubah alamat pemulihan di portal perekrut. Jangan pernah mengalihkan alamat lama ke mahasiswa lain karena pesan pemulihan masih dapat masuk.
- Uji dua akun sintetis, nama bentrok, akses silang, pesan masuk, balasan dalam thread, penolakan pengiriman sembarang, webhook berulang, lampiran dan penutupan. Saat membatalkan uji, hentikan pembuatan baru dahulu dan lindungi akses pengguna yang sudah terdaftar.

## Estimasi sebelum mengaktifkan

Hitung jumlah kotak masuk aktif, pesan diterima dan dikirim per bulan, penyimpanan lampiran serta biaya domain tambahan. Tinjau syarat penyedia untuk korespondensi pengguna akhir dan persetujuan privasi. Kredit Keenable hanya untuk layanan Keenable. Tidak ada pembelian akun email dalam usulan ini.
