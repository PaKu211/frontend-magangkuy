-- Only the original synthetic seed. Set undo to true for a guarded content rollback.
DO $$
DECLARE undo constant boolean := false;
  affected integer;
  old_task constant text := 'Simulasi seleksi. Kerjakan studi kasus tim menggunakan data contoh dan presentasikan hasilnya.';
  old_requirement constant text := 'Siapkan portofolio contoh. Jangan kirim CV asli.';
BEGIN
  WITH roles(role_name,task,requirement,benefit) AS (VALUES
    ('Analis Data','Bersihkan data aktivitas, susun dasbor mingguan dan jelaskan dua perubahan paling penting kepada tim produk.','Bawa contoh kueri SQL dengan JOIN dan grafik sederhana dari data sintetis.','Kelas visualisasi dan ulasan dasbor bersama analis senior.'),
    ('Pengembang Web','Bangun halaman pencarian responsif, sambungkan filter ke API dan uji navigasi keyboard di ponsel serta desktop.','Tunjukkan satu komponen React dengan TypeScript dan penanganan galat.','Sesi pemrograman berpasangan dan ulasan kode setiap pekan.'),
    ('Desainer Produk','Petakan alur pengguna baru, buat prototipe interaktif dan perbaiki titik yang membingungkan setelah uji kegunaan.','Siapkan studi kasus Figma yang memperlihatkan perubahan sebelum dan sesudah pengujian.','Lokakarya desain aksesibel dan bimbingan portofolio.'),
    ('Analis Keamanan','Kelompokkan log simulasi, dokumentasikan peringatan dan susun panduan pelaporan insiden untuk tim dukungan.','Pahami izin berkas Linux dan cara menjelaskan urutan kejadian dari log sintetis.','Laboratorium terisolasi dan sesi evaluasi insiden bersama mentor.'),
    ('Penulis Konten','Susun kalender editorial, wawancarai tim produk dan ubah panduan teknis menjadi artikel singkat untuk mahasiswa.','Sertakan dua tulisan pendek dengan gaya bahasa berbeda dan jelaskan pembaca sasarannya.','Ulasan naskah bersama editor dan klinik penulisan.'),
    ('Penguji Perangkat Lunak','Susun skenario uji dari cerita pengguna, otomatisasi alur utama dan tulis langkah reproduksi untuk setiap masalah.','Tunjukkan satu uji Playwright yang memeriksa hasil interaksi pengguna.','Akses perangkat uji dan pendampingan otomasi mingguan.')
  ), teams(n,team,project) AS (VALUES
    (1,'Edukasi','kelas daring untuk mahasiswa baru'),
    (2,'Mobilitas','pemesanan transportasi antarkampus'),
    (3,'Komunitas','pendaftaran kegiatan organisasi mahasiswa'),
    (4,'Karier','penjadwalan konsultasi karier')
  ), briefs AS (
    SELECT role_name || ' · Tim ' || n AS original, role_name || ' · ' || team AS title,
      'Proyek ' || project || '. ' || task AS description, requirement, benefit FROM roles CROSS JOIN teams
  )
  UPDATE mk.listings l SET title=CASE WHEN undo THEN b.original ELSE b.title END,
    description=CASE WHEN undo THEN old_task ELSE b.description END,
    requirements=CASE WHEN undo THEN old_requirement ELSE b.requirement END,
    benefits=CASE WHEN undo THEN NULL ELSE b.benefit END
  FROM briefs b, mk.organizations o, mk.organizations u
  WHERE o.id=l.company_id AND o.slug='demo-karsa' AND u.id=l.campus_id AND u.slug='demo-campus'
    AND l.state='published' AND l.channel='internal'
    AND NOT EXISTS (SELECT FROM mk.applications a WHERE a.listing_id=l.id)
    AND ((NOT undo AND l.version=1 AND l.title=b.original AND l.description=old_task
          AND l.requirements=old_requirement AND l.benefits IS NULL)
      OR (undo AND l.version=2 AND l.title=b.title AND l.description=b.description
          AND l.requirements=b.requirement AND l.benefits=b.benefit));
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 24 THEN RAISE EXCEPTION 'Unexpected demo snapshot, cancelled'; END IF;
END $$;
