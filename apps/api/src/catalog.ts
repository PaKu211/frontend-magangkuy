import { exampleDate, filterJobs, type Job, keys, sorts, value } from "@mk/contracts/catalog";
import { identifier } from "@mk/contracts/personal";
import { Hono } from "hono";
import { databaseJobs } from "./catalog-store";
import type { Config } from "./session";

// Fixed teaching snapshot. Never represent these as applications to real employers.
type Row = [
  string,
  string,
  string,
  string,
  number,
  number | null,
  boolean,
  string,
  number | null,
  string,
  string,
  string,
];
const rows: Row[] = [
  [
    "Frontend Developer",
    "Orbit Digital",
    "Jakarta",
    "Hybrid",
    24,
    3000000,
    true,
    "Teknologi",
    5,
    "React,TypeScript,Git",
    "Bangun komponen halaman transaksi dan uji tampilannya di ponsel bersama tim produk.",
    "Sertakan satu proyek React yang bisa ditinjau.",
  ],
  [
    "Product Designer",
    "Studio Lapis",
    "Bandung",
    "Remote",
    12,
    2500000,
    true,
    "Desain",
    9,
    "Figma,UI/UX,Prototyping",
    "Rancang alur pemesanan dan uji prototipe bersama pengguna.",
    "Lampirkan satu studi kasus yang menjelaskan keputusan desainmu.",
  ],
  [
    "Data Analyst",
    "Ruang Data",
    "Tangerang",
    "Onsite",
    24,
    3500000,
    false,
    "Data",
    3,
    "SQL,Python,Excel",
    "Bersihkan data penjualan, buat dasbor mingguan dan jelaskan tren untuk tim bisnis.",
    "Mampu menulis kueri dengan JOIN dan menjelaskan hasilnya.",
  ],
  [
    "Backend Developer",
    "Akar Sistem",
    "Jakarta",
    "Remote",
    16,
    3200000,
    true,
    "Teknologi",
    14,
    "Go,PostgreSQL,Docker",
    "Kembangkan API inventaris dengan pengujian integrasi dan dokumentasi endpoint.",
    "Pahami dasar HTTP dan database relasional.",
  ],
  [
    "Social Media Specialist",
    "Sora Kreatif",
    "Tangerang Selatan",
    "Hybrid",
    12,
    1800000,
    false,
    "Pemasaran",
    7,
    "Copywriting,Canva,Analytics",
    "Susun kalender kampanye dan evaluasi jangkauan konten tiap pekan.",
    "Bawa dua contoh konten buatan sendiri.",
  ],
  [
    "Cybersecurity Analyst",
    "Nusa Aman",
    "Depok",
    "Onsite",
    16,
    null,
    true,
    "Teknologi",
    12,
    "Linux,SIEM,Jaringan",
    "Tinjau log simulasi dan dokumentasikan temuan untuk tim pertahanan jaringan.",
    "Pahami log Linux dan dasar jaringan TCP/IP.",
  ],
  [
    "UX Researcher",
    "Lensa Produk",
    "Yogyakarta",
    "Remote",
    12,
    0,
    false,
    "Desain",
    4,
    "Riset,Figma,Analisis",
    "Siapkan panduan wawancara dan rangkum hasil uji kegunaan.",
    "Sertakan contoh laporan riset atau proyek kampus.",
  ],
  [
    "Mobile Developer",
    "Kelana Labs",
    "Jakarta",
    "Hybrid",
    24,
    4000000,
    true,
    "Teknologi",
    21,
    "Flutter,Dart,Git",
    "Kembangkan fitur peta perjalanan dan tes antarmuka aplikasi.",
    "Pernah membuat aplikasi sederhana dengan Flutter.",
  ],
  [
    "Data Engineer",
    "Arus Analitika",
    "Surabaya",
    "Remote",
    16,
    2800000,
    false,
    "Data",
    null,
    "Python,SQL,ETL",
    "Buat validasi data masuk dan pantau kualitas proses ETL.",
    "Terbiasa memproses CSV dengan Python.",
  ],
  [
    "Graphic Designer",
    "Pola Visual",
    "Tangerang",
    "Onsite",
    12,
    2000000,
    true,
    "Desain",
    2,
    "Illustrator,Figma,Layout",
    "Siapkan aset visual dan template presentasi untuk kampanye pendidikan.",
    "Kirim portofolio tiga karya ilustrasi atau tata letak.",
  ],
  [
    "Digital Marketing",
    "Tumbuh Media",
    "Jakarta",
    "Hybrid",
    16,
    2100000,
    false,
    "Pemasaran",
    0,
    "SEO,Analytics,Konten",
    "Analisis performa pencarian dan rancang percobaan konten organik.",
    "Dapat membaca laporan trafik dan menyusun ringkasan.",
  ],
  [
    "QA Engineer",
    "Titik Uji",
    "Depok",
    "Hybrid",
    24,
    2600000,
    true,
    "Teknologi",
    -1,
    "Playwright,JavaScript,Git",
    "Otomatisasi skenario transaksi menggunakan Playwright.",
    "Pahami JavaScript dan dasar pengujian aplikasi.",
  ],
  [
    "Product Manager Intern",
    "Karsa Produk",
    "Tangerang Selatan",
    "Hybrid",
    16,
    3100000,
    true,
    "Produk",
    11,
    "Roadmap,Riset,Analytics",
    "Bantu merumuskan kebutuhan fitur mahasiswa, menulis PRD ringkas, dan memantau metrik adopsi mingguan.",
    "Tertarik pada analisis masalah pengguna dan komunikasi lintas tim.",
  ],
  [
    "Cloud Infrastructure Intern",
    "Awan Nusantara",
    "Jakarta",
    "Remote",
    24,
    3600000,
    true,
    "Teknologi",
    15,
    "Linux,Docker,CI/CD",
    "Siapkan otomasi build, pantau ketersediaan layanan staging, dan rapikan dokumentasi arsitektur.",
    "Memahami dasar Linux, Git, dan konsep jaringan modern.",
  ],
  [
    "Business Intelligence Intern",
    "Nalar Metrik",
    "Bandung",
    "Hybrid",
    16,
    2900000,
    true,
    "Data",
    8,
    "SQL,Looker,Spreadsheet",
    "Rancang dasbor kinerja kanal pembelajaran dan sajikan temuan utama dalam rapat pekanan.",
    "Nyaman mengolah tabel data besar dan menyusun ringkasan visual.",
  ],
  [
    "Finance & Accounting Intern",
    "Sinar Finansial",
    "Jakarta",
    "Onsite",
    12,
    2400000,
    false,
    "Keuangan",
    6,
    "Excel,Rekonsiliasi,Pelaporan",
    "Bantu pencatatan transaksi operasional, rekonsiliasi faktur, dan penyusunan laporan kas bulanan.",
    "Teliti dengan angka dan memahami dasar akuntansi.",
  ],
  [
    "People Operations Intern",
    "Teras Talenta",
    "Tangerang",
    "Hybrid",
    12,
    2200000,
    true,
    "Operasional",
    18,
    "Rekrutmen,Administrasi,Komunikasi",
    "Koordinasikan jadwal wawancara, rapikan dokumen orientasi peserta magang, dan evaluasi kepuasan program.",
    "Rapi dalam administrasi dan ramah saat berkomunikasi dengan kandidat.",
  ],
  [
    "Motion Graphic Designer",
    "Gerak Studio",
    "Yogyakarta",
    "Remote",
    16,
    2700000,
    false,
    "Desain",
    10,
    "After Effects,Figma,Storyboarding",
    "Produksi video penjelasan singkat 30–60 detik untuk kampanye edukasi dan media sosial.",
    "Lampirkan tautan showreel atau dua contoh animasi pendek.",
  ],
];
const date = (offset: number) =>
  new Date(Date.parse(exampleDate) + offset * 86400000).toISOString().slice(0, 10);
export const jobs: Job[] = rows.map(
  (
    [
      title,
      company,
      city,
      mode,
      durationWeeks,
      pay,
      verified,
      field,
      offset,
      skills,
      task,
      requirement,
    ],
    i,
  ) => ({
    id: `a0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    title,
    company,
    city,
    mode,
    durationWeeks,
    pay,
    verified,
    field,
    deadline: offset === null ? null : date(offset),
    published: date(-i),
    skills: skills.split(","),
    task,
    requirement,
    logo: i % 6,
    benefits: verified
      ? "Mentoring mingguan dan sertifikat penyelesaian."
      : "Sesi umpan balik bersama pembimbing tim.",
  }),
);
// The teaching dataset is a fixed public snapshot. Never cache account-specific responses here.
export function createCatalog(snapshot: Job[], persistent = false) {
  const catalog = new Hono();
  let newest: Job[] | undefined;
  catalog.get("/", (c) => {
    const p = new URL(c.req.url).searchParams;
    const limit = Number(p.get("limit") ?? 20);
    const bad = () => c.json({ error: { code: "INVALID_QUERY" } }, 422);
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      (p.get("q")?.length ?? 0) > 160 ||
      !Object.hasOwn(sorts, p.get("sort") ?? "newest") ||
      keys.some((k) => p.getAll(k).some((v) => !snapshot.some((j) => value(j, k) === v)))
    )
      return bad();
    const simple =
      !persistent &&
      !p.get("q") &&
      (p.get("sort") ?? "newest") === "newest" &&
      !keys.some((k) => p.has(k));
    if (simple && !newest) newest = filterJobs(snapshot, p);
    const refs = persistent ? p.getAll("ref") : [];
    if (refs.length > 50 || refs.some((id) => !identifier.safeParse(id).success)) return bad();
    const result = refs.length
      ? snapshot.filter((j) => refs.includes(j.id))
      : simple && newest
        ? newest
        : filterJobs(snapshot, p);
    const cursor = p.get("cursor");
    const start = cursor ? result.findIndex((j) => j.id === cursor) + 1 : 0;
    if (cursor && !start) return bad();
    const items = refs.length ? result : result.slice(start, start + limit);
    return c.json({
      items,
      total: result.length,
      facets: persistent
        ? Object.fromEntries(
            keys.map((k) => [k, [...new Set(snapshot.map((j) => value(j, k)))].sort()]),
          )
        : undefined,
      nextCursor: !refs.length && start + limit < result.length ? items.at(-1)?.id : null,
      asOf:
        snapshot[0]?.live?.asOf ??
        (persistent ? new Date(Date.now() + 25200000).toISOString().slice(0, 10) : exampleDate),
      persistent,
    });
  });
  catalog.get("/:id", (c) => {
    const job = snapshot.find((j) => j.id === c.req.param("id"));
    return job
      ? c.json({
          data: job,
          asOf:
            snapshot[0]?.live?.asOf ??
            (persistent ? new Date(Date.now() + 25200000).toISOString().slice(0, 10) : exampleDate),
          persistent,
        })
      : c.json({ error: { code: "NOT_FOUND" } }, 404);
  });
  return catalog;
}
const demo = createCatalog(jobs);
export const catalog = new Hono<{ Bindings: Config }>();
catalog.on("GET", ["/", "/:id"], async (c) => {
  const id = c.req.param("id");
  const path = (id ? `/${encodeURIComponent(id)}` : "/") + new URL(c.req.url).search;
  if (c.env?.CATALOG_ENABLED !== "true") return demo.request(path);
  const url = c.env.HYPERDRIVE?.connectionString ?? c.env.DATABASE_URL;
  try {
    if (!url) throw Error();
    const page = await databaseJobs(
      url,
      new URLSearchParams(id ? "" : new URL(c.req.url).search),
      id,
    );
    c.header("Cache-Control", "no-store");
    if (!id) return c.json(page);
    const source = page.items;
    const response = await createCatalog(source, true).request(path);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof RangeError)
      return c.json({ error: { code: "INVALID_QUERY" } }, 422, { "Cache-Control": "no-store" });
    return c.json({ error: { code: "CATALOG_UNAVAILABLE" } }, 503, { "Cache-Control": "no-store" });
  }
});
