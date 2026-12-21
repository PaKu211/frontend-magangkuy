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
  id: string;
  title: string;
  company: string;
  logo: number;
  city: string;
  mode: string;
  version: number;
  history: { seq: number; stage: Stage; at: string }[];
  notes: { id: string; body: string; updated: string }[];
  archived: boolean;
};
export type Action =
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
    ],
    ...rows.map((r) => [
      r.title,
      r.company,
      r.city,
      r.mode,
      stages[current(r)],
      r.history.find((e) => e.stage === "submitted")?.at ?? "",
      r.history.at(-1)?.at ?? "",
      r.archived ? "Ya" : "Tidak",
      "Dicatat sendiri",
    ]),
  ];
  return `\uFEFF${table.map((line) => line.map(cell).join(",")).join("\r\n")}`;
}
