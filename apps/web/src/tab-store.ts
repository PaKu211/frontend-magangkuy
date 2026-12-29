import type { Job } from "@mk/contracts/catalog";
import { pin } from "@mk/contracts/documents";
import { type Action, createEntry, type Entry, revise, stages } from "@mk/contracts/tracker";
import { getItem, setItem } from "./cloud-store";
import { readDocs } from "./doc-store";

const key = "mk:applications:v1";
let memory: Entry[] = [];
let volatile = false;
export function readEntries(): Entry[] {
  if (volatile) return memory;
  try {
    const data: Entry[] = JSON.parse(getItem(key) ?? "[]");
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
      setItem(key, JSON.stringify(rows));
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
  if (action.type === "attachments") {
    const docs = readDocs();
    action = {
      type: "attachments",
      pins: action.pins.map((p) => {
        const v = docs.find((v) => v.id === p.id);
        if (!v) throw Error("Versi tidak ditemukan.");
        return pin(v);
      }),
    };
  }
  const updated = revise(found, entry.version, action, new Date().toISOString());
  return writeEntries(rows.map((r) => (r.id === entry.id ? updated : r)));
}
