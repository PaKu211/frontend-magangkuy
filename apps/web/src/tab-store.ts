import type { Job } from "@mk/contracts/catalog";
import { type Action, createEntry, type Entry, revise, stages } from "@mk/contracts/tracker";

const key = "mk:applications:v1";
let memory: Entry[] = [];
let volatile = false;
export function readEntries(): Entry[] {
  if (volatile) return memory;
  try {
    const data: Entry[] = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (
      !Array.isArray(data) ||
      data.some(
        (r) =>
          !Array.isArray(r.notes) ||
          !r.history?.length ||
          !r.history.every((e) => Object.hasOwn(stages, e.stage)),
      )
    )
      throw Error();
    memory = data;
  } catch {
    volatile = true;
  }
  return memory;
}
export function temporary() {
  return volatile;
}
export function writeEntries(rows: Entry[]) {
  if (!volatile) {
    try {
      sessionStorage.setItem(key, JSON.stringify(rows));
    } catch {
      throw Error("Penyimpanan tab penuh. Ekspor data sebelum melanjutkan.");
    }
  }
  memory = rows;
  window.dispatchEvent(new Event("mk-entries"));
  return rows;
}
export function track(job: Job) {
  const rows = readEntries();
  if (rows.some((r) => r.id === job.id)) return rows;
  return writeEntries([createEntry(job, new Date().toISOString()), ...rows]);
}
export function changeEntry(entry: Entry, action: Action) {
  const rows = readEntries();
  const found = rows.find((r) => r.id === entry.id);
  if (!found) throw Error("Lamaran tidak ditemukan.");
  const updated = revise(found, entry.version, action, new Date().toISOString());
  return writeEntries(rows.map((r) => (r.id === entry.id ? updated : r)));
}
