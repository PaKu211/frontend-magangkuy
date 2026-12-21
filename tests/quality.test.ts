import { expect, it } from "vitest";
import { createCatalog, jobs } from "../apps/api/src/catalog";
import { filterJobs } from "../packages/contracts/catalog";
import { type Reminder, reconcile, type Target } from "../packages/contracts/reminders";

it("N02 reads a synthetic 10k catalogue in a burst of 50 local requests", async () => {
  const snapshot = [...jobs];
  for (let i = snapshot.length; i < 10000; i++) {
    const template = jobs[i % jobs.length];
    if (!template) throw Error("Missing fixture");
    snapshot.push({ ...template, id: `synthetic-${i}` });
  }
  const api = createCatalog(snapshot);
  const start = performance.now();
  const samples = await Promise.all(
    Array.from({ length: 50 }, async () => {
      const response = await api.request("/?limit=20");
      const body = (await response.json()) as { total: number; items: unknown[] };
      return {
        ms: performance.now() - start,
        status: response.status,
        total: body.total,
        count: body.items.length,
      };
    }),
  );
  const p95 = samples.map((s) => s.ms).sort((a, b) => a - b)[47];
  console.log("N02 local", { p95, errors: samples.filter((s) => s.status >= 500).length });
  expect(samples.every((s) => s.total === 10000 && s.count === 20 && s.status === 200)).toBe(true);
}, 30000);
it("N02 isolates filters, ordering and pagination from the default snapshot", async () => {
  const app = createCatalog(jobs);
  const page = async (q: string) => {
    const response = await app.request(`/?limit=2&${q}`);
    expect(response.status).toBe(200);
    return (await response.json()) as { items: typeof jobs; nextCursor: string | null };
  };
  const first = await page("");
  for (const q of ["q=Bandung", "sort=pay", "mode=Remote", "sort=closing", "sort=newest"]) {
    expect((await page(q)).items).toEqual(filterJobs(jobs, new URLSearchParams(q)).slice(0, 2));
  }
  expect((await page(`cursor=${first.nextCursor}`)).items).toEqual(
    filterJobs(jobs, new URLSearchParams()).slice(2, 4),
  );
  expect(await page("")).toEqual(first);
});

it("N06 reconciles 100 scheduled alerts across midnight with retries and no duplicates", () => {
  const start = Date.parse("2026-12-21T23:58:00+07:00");
  const targets: Target[] = Array.from({ length: 100 }, (_, i) => ({
    key: `app:ext-${i}`,
    apply: true,
    title: "Demo",
    company: "Demo",
    path: `/lamaran/ext-${i}`,
    inactive: false,
    closes: null,
  }));
  const rows: Reminder[] = targets.map((t, i) => ({
    id: String(i),
    kind: "interview",
    target: t.key,
    dueAt: new Date(start + i * 60000).toISOString(),
    zone: "Asia/Jakarta",
    readAt: null,
    firedAt: null,
  }));
  let inbox = rows;
  for (let i = 0; i < 100; i++) {
    const now = start + i * 60000;
    if (i % 10 === 0) reconcile(inbox, targets, [], false, now);
    inbox = reconcile(inbox, targets, [], false, now + (i % 10 === 0 ? 15000 : 0));
  }
  expect(new Set(inbox.map((row) => row.id)).size).toBe(rows.length);
  expect(inbox).toHaveLength(rows.length);
  const delays = inbox.map((r) => Date.parse(r.firedAt ?? "") - Date.parse(r.dueAt));
  expect(delays.every((ms) => ms >= 0)).toBe(true);
  expect(delays.filter((ms) => ms <= 300000).length / rows.length).toBeGreaterThanOrEqual(0.99);
  expect(reconcile(inbox, targets, [], false, start + 86400000)).toEqual(inbox);
});

import { asJob } from "../apps/api/src/catalog-store";
import api from "../apps/api/src/index";

it("uses the database clock, masks unsafe links and never substitutes sample data on failure", async () => {
  const job = asJob({
    id: "bb4229bc-f207-4454-a889-2ab54b32caad",
    version: 1,
    title: "Engineer",
    company: "Contoh",
    city: null,
    description: "Test",
    requirements: "SQL",
    benefits: null,
    mode: "hybrid",
    durationWeeks: null,
    payType: "paid",
    payMin: null,
    payMax: null,
    payPeriod: null,
    channel: "redirect",
    publishedAt: new Date("2029-01-01"),
    closesAt: new Date("2030-01-01T17:00:00Z"),
    expired: false,
    field: "Data",
    skills: ["SQL", "SQL"],
    apply_url: "https://example.org/?token=test",
    as_of: "2030-01-01",
  });
  expect(job.live?.url).toBeNull();
  expect(job.deadline).toBe("2030-01-01");
  expect(
    filterJobs(
      [job],
      new URLSearchParams("q=sql&deadline=soon&payType=paid&durationWeeks=unknown"),
    ),
  ).toEqual([job]);
  expect((await api.request("/api/v1/listings", {}, { CATALOG_ENABLED: "true" })).status).toBe(503);
});
