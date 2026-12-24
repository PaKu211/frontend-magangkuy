import type { Job } from "./catalog";
export const stages = {
  preparing: "Persiapan",
  submitted: "Dilamar",
  screening: "Seleksi",
  test: "Tes",
  interview: "Wawancara",
  offered: "Penawaran",
  accepted: "Diterima",
  declined: "Penawaran ditolak",
  rejected: "Tidak lolos",
  withdrawn: "Ditarik",
};
export type Stage = keyof typeof stages;
export const transitions: Record<Stage, Stage[]> = {
  preparing: ["submitted"],
  submitted: ["screening", "test", "interview", "offered", "rejected", "withdrawn"],
  screening: ["test", "interview", "offered", "rejected", "withdrawn"],
  test: ["interview", "offered", "rejected", "withdrawn"],
  interview: ["test", "offered", "rejected", "withdrawn"],
  offered: ["accepted", "declined", "withdrawn"],
  accepted: [],
  declined: [],
  rejected: [],
  withdrawn: [],
};
export type Entry = {
  attachments?: import("./documents").Pin[];
  id: string;
  title: string;
  company: string;
  logo: number;
  city: string;
  mode: string;
  version: number;
  external?: {
    source: string;
    closesAt: string | null;
    zone: "Asia/Jakarta";
    coverImage?: string | null;
  };
  history: { seq: number; stage: Stage; at: string; dateOnly?: boolean }[];
  notes: { id: string; body: string; updated: string }[];
  archived: boolean;
};
export type Action =
  | { type: "attachments"; pins: import("./documents").Pin[] }
  | { type: "stage"; stage: Stage }
  | { type: "archive"; archived: boolean }
  | { type: "note"; id: string; body: string }
  | { type: "remove"; id: string };
export function current(row: Entry) {
  return row.history.at(-1)?.stage ?? "preparing";
}
export function createEntry(j: Job, at: string): Entry {
  return {
    id: j.id,
    title: j.title,
    company: j.company,
    logo: j.logo,
    city: j.city,
    mode: j.mode,
    version: 1,
    history: [{ seq: 1, stage: "preparing", at }],
    notes: [],
    archived: false,
  };
}
export function revise(row: Entry, expected: number, action: Action, at: string): Entry {
  if (row.version !== expected) throw Error("Data berubah. Buka ulang lamaran ini.");
  const next = { ...row, version: row.version + 1 };
  if (action.type === "archive") return { ...next, archived: action.archived };
  if (row.archived) throw Error("Pulihkan lamaran sebelum mengubahnya.");
  if (action.type === "stage") {
    if (!transitions[current(row)].includes(action.stage))
      throw Error("Perubahan tahap tidak diizinkan.");
    if (
      Date.parse(at) < Date.parse(row.history.at(-1)?.at ?? "") ||
      !Number.isFinite(Date.parse(at))
    )
      throw Error("Periksa jam perangkat.");
    return {
      ...next,
      history: [...row.history, { seq: row.history.length + 1, stage: action.stage, at }],
    };
  }
  if (action.type === "attachments") {
    if (row.external || current(row) !== "preparing")
      throw Error("Lampiran hanya dapat diubah saat persiapan lamaran katalog.");
    if (new Set(action.pins.map((v) => v.kind)).size !== action.pins.length)
      throw Error("Pilih satu versi per jenis.");
    return { ...next, attachments: action.pins };
  }
  const rest = row.notes.filter((n) => n.id !== action.id);
  if (action.type === "remove") return { ...next, notes: rest };
  const body = action.body.trim();
  if (!body || body.length > 4000) throw Error("Catatan harus berisi 1–4.000 karakter.");
  return { ...next, notes: [{ id: action.id, body, updated: at }, ...rest] };
}
export function sample(jobs: Job[], now: number) {
  const paths: Stage[][] = [
    ["submitted", "screening", "interview"],
    ["submitted", "test"],
    ["submitted", "offered"],
    [],
    ["submitted", "rejected"],
  ];
  return jobs.slice(0, paths.length).map((job, i) => {
    const steps = paths[i] ?? [];
    const time = (index: number) =>
      new Date(now - (i + 1) * 3600000 - (steps.length - index) * 86400000).toISOString();
    let row = createEntry(job, time(0));
    for (const [k, stage] of steps.entries())
      row = revise(row, row.version, { type: "stage", stage }, time(k + 1));
    if (!i)
      row = revise(
        row,
        row.version,
        {
          type: "note",
          id: "sample",
          body: "Siapkan demo proyek React dan jelaskan cara menguji komponen.",
        },
        time(steps.length),
      );
    return row;
  });
}
function cell(text: string) {
  const safe = /^[\s\uFEFF]*[=+@-]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function csv(rows: Entry[]) {
  const table = [
    [
      "Posisi",
      "Perusahaan",
      "Kota",
      "Sistem kerja",
      "Tahap",
      "Tanggal dilamar (UTC)",
      "Pembaruan tahap (UTC)",
      "Arsip",
      "Sumber",
      "Tenggat eksklusif (UTC)",
      "Tanggal kirim (WIB)",
    ],
    ...rows.map((r) => [
      r.title,
      r.company,
      r.city,
      r.mode,
      stages[current(r)],
      r.history.find((e) => e.stage === "submitted" && !e.dateOnly)?.at ?? "",
      r.history.at(-1)?.at ?? "",
      r.archived ? "Ya" : "Tidak",
      r.external ? "Eksternal" : "Katalog",
      r.external?.closesAt ?? "",
      r.history
        .filter((e) => e.stage === "submitted")
        .map((e) => wib(e.at))
        .join(""),
    ]),
  ];
  return `\uFEFF${table.map((line) => line.map(cell).join(",")).join("\r\n")}`;
}

export type Draft = {
  title: string;
  company: string;
  source: string;
  deadline: string;
  note: string;
  stage: "preparing" | "submitted";
  sent: string;
  coverImage?: string;
};
export function wib(at: string) {
  return new Date(Date.parse(at) + 7 * 3600000).toISOString().slice(0, 10);
}
function midnight(day: string) {
  return Date.parse(`${day}T00:00:00+07:00`);
}
function validDay(day: string) {
  return (
    /^[1-9]\d{3}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(midnight(day)) &&
    wib(new Date(midnight(day)).toISOString()) === day
  );
}
export function sourceUrl(value: string) {
  if (!/^https:\/\/[^/]/i.test(value) || /[\\\s]/u.test(value) || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.username || url.password || !url.hostname.includes(".") ? null : url;
  } catch {
    return null;
  }
}
export function validateDraft(d: Draft, at: string) {
  const errors: Partial<Record<keyof Draft, string>> = {};
  if (!d.title.trim() || d.title.length > 140) errors.title = "Isi posisi dengan 1–140 karakter.";
  if (!d.company.trim() || d.company.length > 140)
    errors.company = "Isi perusahaan dengan 1–140 karakter.";
  if (d.source.trim() && !sourceUrl(d.source.trim()))
    errors.source = "Gunakan tautan https:// lengkap tanpa nama pengguna atau kata sandi.";
  if (d.stage === "submitted" && (!validDay(d.sent) || d.sent > wib(at)))
    errors.sent = "Isi tanggal kirim hari ini atau sebelumnya (WIB).";
  if (d.deadline && !validDay(d.deadline)) errors.deadline = "Periksa tanggal tenggat.";
  if (d.note.length > 4000) errors.note = "Maksimal 4.000 karakter.";
  return errors;
}
export const normalizeExternal = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\s]+/gu, " ")
    .trim();
export function externalSourceKey(source: string) {
  const u = sourceUrl(source.trim());
  if (!u) return "";
  u.hash = "";
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|fbclid$|gclid$)/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.href.replace(/\/$/, "");
}
export function duplicate(rows: Entry[], d: Draft, ignore?: string) {
  const link = externalSourceKey(d.source);
  return rows.find(
    (r) =>
      r.id !== ignore &&
      ((normalizeExternal(r.title) === normalizeExternal(d.title) &&
        normalizeExternal(r.company) === normalizeExternal(d.company)) ||
        (link && link === externalSourceKey(r.external?.source ?? ""))),
  );
}
export function externalEntry(d: Draft, at: string, previous?: Entry): Entry {
  const error = Object.values(validateDraft(d, at))[0];
  if (error) throw Error(error);
  if (previous && (!previous.external || previous.archived))
    throw Error("Lamaran ini tidak bisa diedit.");
  const coverImage = d.coverImage?.trim() ?? "";
  const external = {
    source: d.source.trim(),
    zone: "Asia/Jakarta" as const,
    closesAt: d.deadline ? new Date(midnight(d.deadline) + 86400000).toISOString() : null,
    ...(coverImage ? { coverImage } : {}),
  };
  const fields = { title: d.title.trim(), company: d.company.trim(), external };
  if (previous) return { ...previous, ...fields, version: previous.version + 1 };
  return {
    ...fields,
    id: `ext-${crypto.randomUUID()}`,
    logo: 0,
    city: "",
    mode: "",
    version: 1,
    archived: false,
    history: [
      {
        seq: 1,
        stage: d.stage,
        at: d.stage === "submitted" ? new Date(midnight(d.sent)).toISOString() : at,
        ...(d.stage === "submitted" ? { dateOnly: true } : {}),
      },
    ],
    notes: d.note.trim() ? [{ id: crypto.randomUUID(), body: d.note.trim(), updated: at }] : [],
  };
}
