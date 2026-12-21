import type { Job } from "./catalog";
import { current, type Entry, transitions, wib } from "./tracker";

const day = 86400000;
export function nextMidnight(now: number) {
  return Date.parse(`${wib(new Date(now).toISOString())}T00:00:00+07:00`) + day;
}
export type Task = {
  id: string;
  title: string;
  company: string;
  deadline: string;
  offset: number;
  tracked: boolean;
};
export function dashboard(rows: Entry[], jobs: Job[], saved: string[], now: number) {
  const today = nextMidnight(now) - day;
  const visible = rows.filter((r) => !r.archived);
  const tracked = new Set(rows.map((r) => r.id));
  const bookmarks = new Set(saved);
  const dates = new Map(jobs.map((j) => [j.id, j.deadline]));
  const tasks: Task[] = [];
  function add(item: Entry | Job, deadline: string | null | undefined, isEntry: boolean) {
    if (!deadline) return;
    const offset = (Date.parse(`${deadline}T00:00:00+07:00`) - today) / day;
    if (!Number.isInteger(offset) || offset > 7) return;
    const { id, title, company } = item;
    tasks.push({ id, title, company, deadline, offset, tracked: isEntry });
  }
  for (const r of visible) {
    if (current(r) !== "preparing") continue;
    const closes = Date.parse(r.external?.closesAt ?? "");
    add(
      r,
      Number.isFinite(closes) ? wib(new Date(closes - 1).toISOString()) : dates.get(r.id),
      true,
    );
  }
  for (const job of jobs)
    if (bookmarks.has(job.id) && !tracked.has(job.id)) add(job, job.deadline, false);
  tasks.sort(
    (a, b) =>
      a.offset - b.offset || a.title.localeCompare(b.title, "id") || a.id.localeCompare(b.id),
  );
  const submitted = visible.filter((r) => r.history.some((e) => e.stage === "submitted"));
  const recent = visible
    .flatMap((r) => r.history.map((e) => ({ id: r.id, title: r.title, company: r.company, ...e })))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.seq - a.seq)
    .slice(0, 4);
  return {
    counts: {
      bookmarks: bookmarks.size,
      submitted: submitted.length,
      active: submitted.filter((r) => transitions[current(r)].length > 0).length,
    },
    overdue: tasks.filter((t) => t.offset < 0),
    today: tasks.filter((t) => t.offset === 0),
    upcoming: tasks.filter((t) => t.offset > 0),
    recent,
    empty: !visible.length && !bookmarks.size,
  };
}
