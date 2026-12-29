import type { Job } from "./catalog";
import { current, type Entry, transitions } from "./tracker";

export const kinds = {
  apply: "Pendaftaran",
  test: "Tes",
  interview: "Wawancara",
  follow: "Tindak lanjut",
};
export type Kind = keyof typeof kinds;
export type Target = {
  key: string;
  title: string;
  company: string;
  path: string;
  apply: boolean;
  closes: number | null;
  inactive: boolean;
};
export type Reminder = {
  id: string;
  target: string;
  kind: Kind;
  dueAt: string;
  zone: "Asia/Jakarta";
  firedAt: string | null;
  readAt: string | null;
};
export function targets(rows: Entry[], jobs: Job[], saved: string[]) {
  const list: Target[] = [];
  const dates = new Map(jobs.map((j) => [j.id, j.deadline]));
  const close = (id: string) => {
    const date = dates.get(id);
    return date ? Date.parse(`${date}T00:00:00+07:00`) + 86400000 : null;
  };
  for (const r of rows) {
    const stage = current(r);
    list.push({
      key: `app:${r.id}`,
      title: r.title,
      company: r.company,
      path: `/lamaran/${r.id}`,
      apply: stage === "preparing",
      inactive: r.archived || !transitions[stage].length,
      closes: r.external?.closesAt ? Date.parse(r.external.closesAt) : close(r.id),
    });
  }
  for (const j of jobs) {
    if (!saved.includes(j.id)) continue;
    const row = rows.find((r) => r.id === j.id);
    list.push({
      key: `job:${j.id}`,
      title: j.title,
      company: j.company,
      path: `/lowongan/${j.id}`,
      apply: true,
      inactive: !!row && (row.archived || current(row) !== "preparing"),
      closes: close(j.id),
    });
  }
  return list;
}
export function allowed(t: Target, kind: Kind, at: number) {
  if (t.inactive) return false;
  if (kind === "apply") return t.apply && (t.closes === null || at < t.closes);
  return t.key.startsWith("app:");
}
export function schedule(
  items: Reminder[],
  t: Target,
  kind: Kind,
  local: string,
  now: number,
  edit?: string,
) {
  const due = Date.parse(`${local}:00+07:00`);
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local) ||
    !Number.isFinite(due) ||
    new Date(due + 7 * 3600000).toISOString().slice(0, 16) !== local ||
    due <= now
  )
    throw Error("Pilih tanggal dan waktu mendatang dalam WIB.");
  if (!allowed(t, kind, due))
    throw Error("Pilih waktu sebelum pendaftaran ditutup atau periksa tahap lamaran.");
  if (edit && !items.some((r) => r.id === edit && !r.firedAt))
    throw Error("Jadwal sudah berubah. Buka ulang pengingat.");
  const dueAt = new Date(due).toISOString();
  const rest = items.filter((r) => r.id !== edit);
  if (
    rest.some(
      (r) =>
        r.kind === kind &&
        r.dueAt === dueAt &&
        (r.target === t.key || (kind === "apply" && r.target.slice(4) === t.key.slice(4))),
    )
  )
    throw Error("Pengingat yang sama sudah dijadwalkan.");
  const event: Reminder = {
    id: crypto.randomUUID(),
    target: t.key,
    kind,
    dueAt,
    zone: "Asia/Jakarta",
    firedAt: null,
    readAt: null,
  };
  return [...rest, event];
}
// Both changes go through the same store commit, so failure leaves the original unread.
export function remindAgain(
  items: Reminder[],
  target: Target,
  id: string,
  local: string,
  now: number,
) {
  const original = items.find((r) => r.id === id && r.target === target.key);
  if (!original?.firedAt || original.readAt)
    throw Error("Notifikasi sudah berubah. Tutup dan periksa kotak masuk.");
  return schedule(items, target, original.kind, local, now).map((r) =>
    r === original ? { ...r, readAt: new Date(now).toISOString() } : r,
  );
}

// One row per occurrence. Delivery and the inbox record are the same atomic write.
export function reconcile(
  items: Reminder[],
  list: Target[],
  saved: string[],
  catalogReady: boolean,
  now: number,
) {
  const result: Reminder[] = [];
  const byKey = new Map(list.map((t) => [t.key, t]));
  for (const r of items) {
    const target = byKey.get(r.target);
    if (!target) {
      if (!catalogReady && r.target.startsWith("job:") && saved.includes(r.target.slice(4)))
        result.push(r);
      continue;
    }
    if (r.firedAt) {
      result.push(r);
      continue;
    }
    const due = Date.parse(r.dueAt);
    if (!allowed(target, r.kind, Math.max(now, due))) continue;
    if (
      r.kind === "apply" &&
      !catalogReady &&
      target.path.startsWith("/lamaran/") &&
      !target.key.startsWith("app:ext-")
    ) {
      result.push(r);
      continue;
    }
    result.push(due <= now ? { ...r, firedAt: new Date(now).toISOString() } : r);
  }
  return result;
}
