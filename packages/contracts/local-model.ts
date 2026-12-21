// Small multinomial Naive Bayes model trained on synthetic line examples.
// The classifier only selects a verbatim line, never generates field values.
const training = {
  title: [
    "Software Engineer Intern",
    "Magang Desain Grafis",
    "Graphic Designer Internship",
    "Web Developer Intern",
    "Data Analyst Intern",
    "Magang Digital Marketing",
    "Product Design Intern",
    "Frontend Engineer",
    "Mobile Developer Internship",
    "Backend Developer Intern",
    "Magang Akuntansi",
    "Marketing Intern",
    "UX Research Intern",
    "Content Writer Intern",
    "Data Science Intern",
    "UI UX Designer",
    "Social Media Specialist",
    "Finance Intern",
    "Human Resources Intern",
    "Quality Assurance Intern",
    "Cyber Security Intern",
  ],
  company: [
    "PT Satu Digital",
    "PT Karya Teknologi",
    "PT Solusi Indonesia",
    "PT Bumi Nusantara",
    "CV Maju Bersama",
    "CV Alam Media",
    "PT Citra Abadi",
    "PT Layanan Prima",
    "PT. Inovasi Mandiri",
    "PT Cahaya Indonesia",
    "PT Sumber Kreasi",
    "CV Solusi Kita",
    "Studio Bentuk",
    "Studio Rancang",
    "Studio Awan",
    "Yayasan Bina Desa",
    "Yayasan Karya Mandiri",
  ],
  other: [
    "We are hiring",
    "Lowongan magang",
    "Magang untuk mahasiswa",
    "Internship program",
    "Open recruitment",
    "Apply now",
    "Hiring interns",
    "Kirim CV dan portfolio",
    "Pengalaman kerja",
    "Fresh graduate",
    "Mahasiswa tingkat akhir",
    "Kualifikasi",
    "Durasi tiga bulan",
    "Bersedia bekerja di kantor",
    "Join our team",
    "Terbuka untuk semua jurusan",
    "Program magang bersertifikat",
    "Requirements",
    "Remote",
    "Jakarta Selatan",
    "Kirim lamaran segera",
    "Apply before deadline",
    "PT atau CV",
    "Magang dibayar",
    "Dibuka lowongan magang",
    "Internship opportunity",
  ],
};
function tokens(s: string) {
  return s.toLowerCase().match(/[\p{L}]+/gu) ?? [];
}
const vocabulary = new Set<string>();
const classes = Object.entries(training).map(([label, lines]) => {
  const words = lines.flatMap(tokens);
  const counts = new Map<string, number>();
  for (const w of words) {
    vocabulary.add(w);
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return { label, counts, total: words.length };
});
export function classify(line: string) {
  const words = tokens(line);
  if (!words.length || words.length > 9 || words.length < 2 || /[\d:!?@]/.test(line)) return null;
  const known = words.filter((w) => vocabulary.has(w));
  const scores = classes
    .map((c) => ({
      label: c.label,
      score: known.reduce(
        (s, w) => s + Math.log(((c.counts.get(w) ?? 0) + 1) / (c.total + vocabulary.size)),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score);
  const best = scores[0],
    second = scores[1];
  if (!best || !second || best.score - second.score < 0.65) return null;
  if (best.label === "company" && /^(?:pt\.?|cv\.?|studio|yayasan)\s/i.test(line)) return "company";
  if (
    best.label === "title" &&
    known.length >= 2 &&
    !/^(?:pt\.?|cv\.?|studio|yayasan)\s/i.test(line)
  )
    return "title";
  return null;
}
