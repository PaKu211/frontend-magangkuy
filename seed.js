export const day = 86400000;
export function date(offset = 0) {
  return new Date(Date.now() + 7 * 3600000 + offset * day)
    .toISOString()
    .slice(0, 10);
}
const listings = [
  [
    "PT Nusantara Digital",
    "Frontend Developer Intern",
    "Frontend",
    "Hybrid",
    "Tangerang Selatan",
    3,
    "Membangun antarmuka web responsif. Berkolaborasi dengan desainer UI/UX. Menguji dan memperbaiki komponen frontend.",
  ],
  [
    "Studio Atlas",
    "UI/UX Design Intern",
    "UI/UX",
    "Remote",
    "Indonesia",
    9,
    "Menyusun wireframe dan prototipe di Figma. Melakukan uji kegunaan dan mendokumentasikan masukan pengguna.",
  ],
  [
    "Karya Data Labs",
    "Data Analyst Intern",
    "Data",
    "On-site",
    "Jakarta",
    12,
    "Membersihkan data transaksi dengan SQL. Menyusun dasbor dan mempresentasikan tren mingguan.",
  ],
  [
    "Ruang Kode",
    "React Developer Intern",
    "Frontend",
    "Remote",
    "Indonesia",
    1,
    "Mengembangkan pustaka komponen React. Menulis pengujian antarmuka dan dokumentasi.",
  ],
  [
    "Awan Teknologi",
    "Backend Engineer Intern",
    "Backend",
    "Hybrid",
    "Bandung",
    6,
    "Menyusun API dan pengujian integrasi. Mengoptimalkan kueri basis data.",
  ],
  [
    "Lintas Aman",
    "Security Analyst Intern",
    "Keamanan",
    "On-site",
    "Tangerang",
    8,
    "Meninjau log bersama tim keamanan. Merangkum insiden dan menyusun laporan mitigasi.",
  ],
  [
    "Bentuk Studio",
    "UX Research Intern",
    "UI/UX",
    "Hybrid",
    "Depok",
    15,
    "Menyiapkan wawancara pengguna. Menyusun peta perjalanan pengguna dan laporan riset.",
  ],
  [
    "Saku Digital",
    "Web Developer Intern",
    "Frontend",
    "Hybrid",
    "Jakarta",
    4,
    "Membangun halaman promosi. Mengukur kecepatan halaman dan memperbaiki aksesibilitas.",
  ],
  [
    "Prisma Insight",
    "Data Engineer Intern",
    "Data",
    "Remote",
    "Indonesia",
    14,
    "Memvalidasi sumber data. Mengembangkan proses transformasi data dengan Python.",
  ],
  [
    "Orbit Sistem",
    "API Developer Intern",
    "Backend",
    "On-site",
    "Bogor",
    7,
    "Membuat modul layanan internal. Mendokumentasikan endpoint dan menulis uji unit.",
  ],
  [
    "Citra Kreasi",
    "Product Design Intern",
    "UI/UX",
    "Hybrid",
    "Tangerang Selatan",
    18,
    "Membuat komponen desain. Meninjau alur produk bersama mentor.",
  ],
  [
    "Bumi Statistik",
    "Business Intelligence Intern",
    "Data",
    "Hybrid",
    "Jakarta",
    -1,
    "Menganalisis data pemasaran. Membuat laporan untuk tim produk.",
  ],
];
export function seed(db) {
  const insert = db.prepare(
    "INSERT INTO jobs (company,title,field,mode,city,deadline,description,published,benefits,contact,owner) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
  );
  listings.forEach(([company, title, field, mode, city, n, desc], i) =>
    insert.run(
      company,
      title,
      field,
      mode,
      city,
      date(n),
      desc,
      date(-2 - i),
      "Pendampingan mentor, sertifikat, dan uang saku.",
      "Tim rekrutmen · " + company + " (simulasi)",
      i === 0 ? "mitra" : "contoh",
    ),
  );
}
// A tiny, valid PDF for the isolated demo profile.
export function exampleCV() {
  const stream =
    "BT /F1 18 Tf 60 740 Td (CV Contoh - Mahasiswa ITTS) Tj 0 -36 Td /F1 12 Tf (Teknologi Informasi | HTML, CSS, JavaScript, React) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return Buffer.from(
    pdf +
      xref +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      pdf.length +
      "\n%%EOF",
  );
}
