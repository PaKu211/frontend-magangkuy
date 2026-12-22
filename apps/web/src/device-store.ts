import { type Entry, stages } from "@mk/contracts/tracker";

export const channel = "magangkuy-device-v1";
const unavailable = "Penyimpanan perangkat tidak tersedia. Periksa izin browser dan ruang kosong.";
export function deviceRows(change?: (items: Entry[]) => Entry[]): Promise<Entry[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(channel, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("list");
    open.onerror = () => reject(Error(unavailable));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("list", change ? "readwrite" : "readonly");
      db.close();
      const store = tx.objectStore("list");
      const read = store.get("entries");
      let rows: Entry[] = [];
      let reason = Error(unavailable);
      tx.onabort = () => reject(reason);
      tx.oncomplete = () => resolve(rows);
      read.onsuccess = () => {
        try {
          rows = read.result ?? [];
          if (
            !Array.isArray(rows) ||
            rows.some(
              (r) =>
                !r.external ||
                typeof r.title !== "string" ||
                typeof r.company !== "string" ||
                typeof r.external.source !== "string" ||
                (r.external.closesAt !== null &&
                  !Number.isFinite(Date.parse(r.external.closesAt))) ||
                !Array.isArray(r.notes) ||
                r.notes.some((n) => typeof n.body !== "string") ||
                !Array.isArray(r.history) ||
                !r.history.length ||
                r.history.some(
                  (h) => !Object.hasOwn(stages, h.stage) || !Number.isFinite(Date.parse(h.at)),
                ),
            )
          )
            throw Error("Daftar perangkat rusak. Data lama tetap dipertahankan.");
          if (change) {
            rows = change(rows);
            if (rows.length) store.put(rows, "entries");
            else store.delete("entries");
          }
        } catch (e) {
          if (e instanceof Error && !(e instanceof DOMException)) reason = e;
          tx.abort();
        }
      };
    };
  });
}
export function download(content: string, name: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Fold without splitting UTF-8 code points. Keep private notes and URLs out of calendars.
function calendarTitle(text: string) {
  let result = "SUMMARY:Tenggat magang - ";
  let bytes = result.length;
  const encoder = new TextEncoder();
  for (const char of text.replace(/[\r\n]+/g, " ").replace(/[\\,;]/g, "\\$&")) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += length;
  }
  return result;
}
export function calendar(row: Entry, day: string) {
  if (!/^ext-[0-9a-f-]{36}$/.test(row.id) || !/^\d{4}-\d\d-\d\d$/.test(day)) return;
  const timestamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0];
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Magangkuy//ID",
    "BEGIN:VEVENT",
    `UID:${row.id}@magangkuy.local`,
    `DTSTAMP:${timestamp}Z`,
    `DTSTART;VALUE=DATE:${day.replaceAll("-", "")}`,
    calendarTitle(`${row.title} - ${row.company}`),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  download(body, "tenggat.ics", "text/calendar;charset=utf-8");
}
