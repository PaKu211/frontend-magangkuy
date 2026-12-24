export const exampleDate = "2026-12-21";
export const facets = {
  mode: "Sistem kerja",
  city: "Kota",
  durationWeeks: "Durasi",
  payType: "Uang saku",
  verified: "Sumber",
  field: "Bidang",
  deadline: "Tenggat",
};
export type Facet = keyof typeof facets;
export const keys = Object.keys(facets) as Facet[];
export const sorts = { newest: "Terbaru", closing: "Tenggat terdekat", pay: "Uang saku tertinggi" };
export type Job = {
  id: string;
  title: string;
  company: string;
  city: string;
  mode: string;
  durationWeeks: number | null;
  live?: {
    version: number;
    asOf: string;
    closesAt: string | null;
    expired: boolean;
    channel: "internal" | "redirect";
    url: string | null;
    payType: "paid" | "unpaid" | "unknown";
    min: string | null;
    max: string | null;
    period: string | null;
  };
  pay: number | null;
  verified: boolean;
  field: string;
  deadline: string | null;
  published: string;
  skills: string[];
  task: string;
  requirement: string;
  benefits: string;
  logo: number;
  coverImage?: string | null;
  logoUrl?: string | null;
};
const day = 86400000;
export function days(job: Job, today = job.live?.asOf ?? exampleDate) {
  if (job.live?.expired) return -1;
  return job.deadline === null
    ? null
    : Math.round((Date.parse(job.deadline) - Date.parse(today)) / day);
}
export function value(job: Job, key: Facet) {
  switch (key) {
    case "verified":
      return String(job.verified);
    case "durationWeeks":
      return job.durationWeeks === null ? "unknown" : String(job.durationWeeks);
    case "payType":
      if (job.live) return job.live.payType;
      return job.pay === null ? "unknown" : job.pay === 0 ? "unpaid" : "paid";
    case "deadline": {
      const d = days(job);
      return d === null ? "unknown" : d < 0 ? "closed" : d <= 7 ? "soon" : "later";
    }
    default:
      return String(job[key]);
  }
}
const labels: Record<string, string> = {
  true: "Mitra kampus",
  false: "Sumber eksternal",
  paid: "Berbayar",
  unpaid: "Tanpa uang saku",
  unknown: "Belum disebutkan",
  closed: "Ditutup",
  soon: "Dalam 7 hari",
  later: "Lebih dari 7 hari",
};
export function label(key: Facet, v: string) {
  return key === "durationWeeks" && v !== "unknown"
    ? `${v} minggu`
    : Object.hasOwn(labels, v)
      ? labels[v]
      : v;
}
export function filterJobs(jobs: Job[], p: URLSearchParams) {
  const words = (p.get("q") ?? "").trim().toLowerCase().split(/\s+/);
  const filters = keys.map((k) => ({ k, options: p.getAll(k) })).filter((f) => f.options.length);
  const sort = p.get("sort");
  return jobs
    .filter((j) => {
      const haystack = [j.title, j.company, j.city, j.mode, j.field, ...j.skills]
        .join(" ")
        .toLowerCase();
      return (
        words.every((w) => haystack.includes(w)) &&
        filters.every(({ k, options }) => options.includes(value(j, k)))
      );
    })
    .sort((a, b) => {
      const left = days(a) ?? 99999,
        right = days(b) ?? 99999;
      const closed = Number(left < 0) - Number(right < 0);
      const order =
        sort === "closing" ? left - right : sort === "pay" ? (b.pay ?? -1) - (a.pay ?? -1) : 0;
      return closed || order || b.published.localeCompare(a.published) || a.id.localeCompare(b.id);
    });
}
