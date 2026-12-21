import { classify } from "@mk/contracts/local-model";
import { sourceUrl } from "@mk/contracts/tracker";
export const labels = {
  title: "Posisi",
  company: "Perusahaan",
  deadline: "Tenggat",
  source: "Tautan sumber",
  city: "Lokasi",
  mode: "Sistem kerja",
  duration: "Durasi",
  pay: "Uang saku",
};
export type Field = keyof typeof labels;
export const keys = Object.keys(labels) as Field[];
export type Values = Record<Field, string | null>;
export type Preview = {
  fields: Values;
  evidence: Values;
  warnings: Partial<Record<Field, string>>;
  assisted: Field[];
};
const tags: Record<Field, RegExp> = {
  title:
    /^(?:posisi(?: magang)?|jabatan|lowongan|role|position|job title|title|opening|dibutuhkan)$/i,
  company: /^(?:perusahaan|company(?: name)?|organisasi|instansi|mitra|employer)$/i,
  deadline:
    /^(?:tenggat(?: pendaftaran)?|deadline(?: pendaftaran)?|batas (?:akhir |waktu )?(?:lamaran|pendaftaran|pengiriman)|lamar sebelum|daftar sebelum|apply (?:by|before)|closing date|ditutup|pendaftaran ditutup)$/i,
  source:
    /^(?:url|link(?: pendaftaran| lamaran)?|daftar|lamar|apply(?: here| now)?|tautan(?: sumber)?|sumber|pendaftaran)$/i,
  city: /^(?:lokasi(?: kerja)?|location|penempatan|kota|city)$/i,
  mode: /^(?:sistem kerja|tipe kerja|mode|work (?:mode|arrangement)|pola kerja)$/i,
  duration: /^(?:durasi(?: magang)?|duration|periode magang)$/i,
  pay: /^(?:uang saku|gaji|kompensasi|stipend|salary|allowance|insentif)$/i,
};
const months = [
  "jan januari january",
  "feb februari february",
  "mar maret march",
  "apr april",
  "mei may",
  "jun juni june",
  "jul juli july",
  "agu ags agustus aug august",
  "sep sept september",
  "okt oktober oct october",
  "nov november",
  "des desember dec december",
];
export function deadline(value: string) {
  const v = value
    .toLowerCase()
    .replace(/([a-z])\.(?=\s)/, "$1")
    .replace(/(\d),(?=\s)/, "$1")
    .replace(/\.$/, "")
    .trim();
  let iso = v;
  const words =
    v.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/) ??
    v.replace(/^([a-z]+) (\d{1,2}) (\d{4})$/, "$2 $1 $3").match(/^(\d{1,2}) ([a-z]+) (\d{4})$/);
  if (words) {
    const m = months.findIndex((names) => names.split(" ").includes(words[2] ?? "")) + 1;
    iso = `${words[3]}-${String(m).padStart(2, "0")}-${words[1]?.padStart(2, "0")}`;
  }
  const numeric = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numeric) {
    if (Number(numeric[1]) <= 12) return null;
    iso = `${numeric[3]}-${numeric[2]?.padStart(2, "0")}-${numeric[1]}`;
  }
  if (!/^20\d\d-\d\d-\d\d$/.test(iso) || !Number.isFinite(Date.parse(iso))) return null;
  return new Date(iso).toISOString().slice(0, 10) === iso ? iso : null;
}
export function publicLink(value: string) {
  const u = sourceUrl(value);
  if (
    !u ||
    u.hash ||
    [...u.searchParams.keys()].some((k) =>
      /token|key|signature|auth|password|session|credential|code/i.test(k),
    )
  )
    return null;
  return value;
}
const unsafe =
  /(?:ignore|abaikan|lupakan|instruksi|instructions?|system prompt|system message|assistant:|<[^>]*>|javascript:|data:text|override|\u202e)/i;
const privateData =
  /(?:\b(?:nik|nim|password|kata sandi|nomor rekening|alamat rumah|tanggal lahir|curriculum vitae|resume pribadi)\s*[:=]|\b\d{16}\b|\S+@\S+\.\S+|(?:\+62|\b08)(?:[ -]?\d){8,})/i;
function clean(s: string) {
  return s
    .replace(/^[\s*•#>–-]+/u, "")
    .replace(/\*\*/g, "")
    .trim();
}
function normalize(k: Field, v: string) {
  if (
    !v ||
    unsafe.test(v) ||
    privateData.test(v) ||
    /^(?:n\/a|tba|tbd|unknown|belum diketahui|tidak disebutkan|[-–]+)$/i.test(v)
  )
    return null;
  if (k === "source") return publicLink(v);
  if (k === "deadline") return deadline(v);
  if (v.length > 140 || /https?:|[<>]/i.test(v)) return null;
  if (k === "mode" && !/^(?:wfh|wfo|wfa|remote|hybrid|on[ -]?site|daring|luring)$/i.test(v))
    return null;
  if (k === "duration" && !/^[1-9]\d?([ –-]+\d+)?\s*(?:bulan|minggu|months?|weeks?)$/i.test(v))
    return null;
  if (
    k === "pay" &&
    !/^(?:(?:rp\.?|idr)\s*\d[\d., ]*(?:\s*(?:juta|jt|ribu|rb))?(?:\s*(?:\/|per )\s*(?:bulan|month|hari|day))?|unpaid|paid|tanpa uang saku|tidak dibayar|berbayar)$/i.test(
      v,
    )
  )
    return null;
  return v;
}
const blank = (): Values => ({
  title: null,
  company: null,
  deadline: null,
  source: null,
  city: null,
  mode: null,
  duration: null,
  pay: null,
});
export function extractListing(text: string, assist = false): Preview {
  if (!text.trim() || text.length > 8000) throw Error("Tempel 1–8.000 karakter teks lowongan.");
  if (privateData.test(text))
    throw Error("Hapus informasi pribadi, email atau nomor telepon sebelum melanjutkan.");
  const fields = blank(),
    evidence = blank(),
    warnings: Preview["warnings"] = {},
    assisted: Field[] = [];
  const free: string[] = [];
  function capture(k: Field, raw: string, line: string) {
    const value = normalize(k, raw);
    if (warnings[k]) return;
    if (!value || (fields[k] && fields[k] !== value)) {
      warnings[k] = value
        ? "Ada beberapa nilai. Pilih satu secara manual."
        : k === "deadline"
          ? "Tanggal tidak jelas. Pastikan hari, bulan, dan tahun."
          : k === "source"
            ? "Gunakan tautan HTTPS publik tanpa token."
            : "Periksa nilai ini secara manual.";
      fields[k] = null;
      evidence[k] = k === "source" ? null : line.slice(0, 220);
      return;
    }
    fields[k] = value;
    evidence[k] = line;
  }
  for (const part of text.split(/[\r\n|•]+/u)) {
    const line = clean(part);
    if (!line || line.length > 2200 || unsafe.test(line)) continue;
    const pair = line.match(/^(.{1,40}?)(?:\s*[:=：]\s*|\s+[-–—]\s+)(.+)$/u);
    const k = pair ? keys.find((k) => tags[k].test(pair[1]?.trim() ?? "")) : undefined;
    if (k && pair?.[2]) {
      capture(k, pair[2].trim(), line);
      continue;
    }
    if (/^https?:\/\//i.test(line)) {
      capture("source", line, line);
      continue;
    }
    const due = line.match(
      /^(?:apply by|deadline|daftar sebelum|pendaftaran ditutup|tenggat)\s+(.+)$/i,
    );
    if (due?.[1]) {
      capture("deadline", due[1], line);
      continue;
    }
    const both = line.match(
      /^(.{2,100}\b(?:internship|intern|magang))\s+(?:at|di|@)\s+(.{2,120})$/i,
    );
    if (both?.[1] && both[2]) {
      capture("title", both[1], line);
      capture("company", both[2], line);
      continue;
    }
    if (line.length <= 140) free.push(line);
  }
  if (assist) {
    const missing = new Set(keys.filter((k) => !fields[k] && !warnings[k]));
    for (const line of free) {
      const k = classify(line);
      if (k && missing.has(k)) capture(k, line, line);
    }
    for (const k of missing) if (fields[k]) assisted.push(k);
  }
  return { fields, evidence, warnings, assisted };
}
