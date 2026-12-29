import type { Job } from "@mk/contracts/catalog";
import { kinds, type Reminder, reconcile, targets } from "@mk/contracts/reminders";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getItem, setItem } from "./cloud-store";
import { readEntries } from "./tab-store";

const key = "mk:reminders:v1";
const failed =
  "Pengingat belum tersimpan. Periksa ruang penyimpanan tab. Aplikasi akan mencoba lagi.";
function read(): Reminder[] {
  const data: Reminder[] = JSON.parse(getItem(key) ?? "[]");
  if (
    !Array.isArray(data) ||
    data.some(
      (r) =>
        typeof r.id !== "string" ||
        typeof r.target !== "string" ||
        !Object.hasOwn(kinds, r.kind) ||
        !Number.isFinite(Date.parse(r.dueAt)),
    )
  )
    throw Error("Invalid reminders");
  return data;
}
export function useReminders(jobs: Job[], saved: string[], ready: boolean) {
  const [rows, setRows] = useState(readEntries);
  const list = useMemo(() => targets(rows, jobs, saved), [rows, jobs, saved]);
  const [items, setItems] = useState<Reminder[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () => setRows(readEntries());
    window.addEventListener("mk-entries", refresh);
    return () => window.removeEventListener("mk-entries", refresh);
  }, []);
  const commit = useCallback(
    (change?: (current: Reminder[]) => Reminder[]) => {
      let original: Reminder[];
      try {
        original = read();
      } catch {
        setError("Penyimpanan pengingat tidak tersedia di tab ini.");
        return false;
      }
      const latest = reconcile(original, list, saved, ready, Date.now());
      const next = change ? change(latest) : latest;
      try {
        if (JSON.stringify(original) !== JSON.stringify(next)) setItem(key, JSON.stringify(next));
        setItems((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
        setError("");
        return true;
      } catch {
        setError(failed);
        return false;
      }
    },
    [list, saved, ready],
  );
  useEffect(() => {
    // Reread on each attempt so an old timer cannot overwrite edits or replay delivery.
    let timer = 0;
    const sync = () => {
      clearTimeout(timer);
      const ok = commit();
      if (!ok) {
        timer = window.setTimeout(sync, 15000);
        return;
      }
      const now = Date.now();
      const delay = items.reduce((ms, r) => {
        const wait = Date.parse(r.dueAt) - now;
        return r.firedAt || wait <= 0 ? ms : Math.min(wait, ms);
      }, 60000);
      timer = window.setTimeout(sync, delay);
    };
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [commit, items]);
  const pending = items.filter((r) => !r.firedAt).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const inbox = items.filter((r) => r.firedAt).sort((a, b) => b.dueAt.localeCompare(a.dueAt));
  return {
    list,
    items,
    pending,
    inbox,
    unread: inbox.filter((r) => !r.readAt).length,
    commit,
    error,
    retry: () => commit(),
  };
}
export type Center = ReturnType<typeof useReminders>;
