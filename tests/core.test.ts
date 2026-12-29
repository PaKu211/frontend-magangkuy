import { expect, it } from "vitest";
import api from "../apps/api/src/index";
import { health, healthPath } from "../packages/contracts";

it("keeps health public and minimal", async () => {
  const r = await api.request(healthPath);
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(health.parse(await r.json())).toEqual({ status: "ok" });
  expect(health.safeParse({ status: "ok", details: "extra" }).success).toBe(false);
});
it("rejects unknown routes and unsupported writes", async () => {
  expect((await api.request("/api/v1/missing")).status).toBe(404);
  expect((await api.request(healthPath, { method: "POST" })).status).toBe(404);
});

import { createApp } from "../apps/api/src/app";

const path = "/api/v1/me";
const origin = "https://example.org";
const env = {
  AUTH_ENABLED: "true",
  APP_ORIGIN: origin,
  CLERK_ISSUER: "https://issuer.example.org",
  DATABASE_URL: "unused",
};
const headers = {
  Authorization: "Bearer synthetic",
  "Content-Type": "application/json",
  "If-Match": '"1"',
};
it("keeps private endpoints closed while authentication is paused", async () => {
  expect((await api.request(path)).status).toBe(401);
  const response = await api.request(path, { headers }, { ...env, AUTH_ENABLED: "false" });
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect((await api.request(path, { headers }, env)).status).toBe(401);
});
it("validates owner fields and optimistic locking before profile writes", async () => {
  const app = createApp(
    async () => ({ issuer: env.CLERK_ISSUER, subject: "user_Test" }),
    async (_url, _who, change) => {
      if (change?.version !== 1) return "conflict";
      return {
        version: 2,
        data: {
          id: "00000000-0000-4000-8000-000000000001",
          displayName: change.input.displayName ?? "Test",
          timezone: "UTC",
          memberships: [],
        },
      };
    },
  );
  const send = (body: unknown, tag = '"1"') =>
    app.request(
      path,
      { method: "PATCH", headers: { ...headers, "If-Match": tag }, body: JSON.stringify(body) },
      env,
    );
  expect((await send({ role: "campus_admin" })).status).toBe(422);
  expect((await send({ timezone: "invalid" })).status).toBe(422);
  expect((await send({ displayName: "Demo" }, "")).status).toBe(428);
  expect((await send({ displayName: "Demo" }, '"2"')).status).toBe(412);
  const ok = await send({ displayName: "Demo" });
  expect(ok.status).toBe(200);
  expect(ok.headers.get("etag")).toBe('"2"');
});

it("returns verified role and database memberships without enabling publishing or accepting role writes", async () => {
  let active = true;
  const userId = "00000000-0000-4000-8000-000000000001";
  const orgId = "00000000-0000-4000-8000-000000000002";
  const app = createApp(
    async () => ({ issuer: env.CLERK_ISSUER, subject: "user_Test", role: "company", mfa: true }),
    async () =>
      active
        ? {
            version: 1,
            data: {
              id: userId,
              displayName: "Synthetic",
              timezone: "UTC",
              memberships: [{ orgId, role: "recruiter" }],
            },
          }
        : "denied",
  );
  const access = "/api/v1/me/access";
  expect((await app.request(access, {}, env)).status).toBe(401);
  expect((await app.request(access, { headers }, { ...env, AUTH_ENABLED: "false" })).status).toBe(
    503,
  );
  const result = await app.request(`${access}?role=campus_admin`, { headers }, env);
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toContain("no-store");
  expect(await result.json()).toEqual({
    userId,
    role: "company",
    mfa: true,
    memberships: [{ orgId, role: "recruiter" }],
  });
  expect(
    (
      await app.request(
        access,
        { method: "PATCH", headers, body: JSON.stringify({ role: "campus_admin" }) },
        env,
      )
    ).status,
  ).toBe(404);
  active = false;
  expect((await app.request(access, { headers }, env)).status).toBe(403);
});

it("paginates public positions without duplicates and supports deep links", async () => {
  const url = "/api/v1/listings";
  const get = async (query: string) =>
    (await (await api.request(url + query)).json()) as {
      items: { id: string; title: string }[];
      nextCursor: string;
      total: number;
    };
  const first = await get("?limit=6");
  const all = [...first.items];
  let cursor: string | null = first.nextCursor;
  while (cursor) {
    const next = await get(`?limit=6&cursor=${cursor}`);
    all.push(...next.items);
    cursor = next.nextCursor;
  }
  expect(new Set(all.map((j) => j.id)).size).toBe(first.total);
  expect(cursor).toBeNull();
  expect((await api.request(`${url}/${first.nextCursor}`)).status).toBe(200);
  expect((await api.request(`${url}/missing`)).status).toBe(404);
  for (const q of ["?limit=51", "?cursor=x", "?mode=bad", "?sort=no"])
    expect((await api.request(url + q)).status).toBe(422);
  expect(
    (await get("?mode=Remote&mode=Hybrid&city=Jakarta&field=Teknologi&sort=pay")).items[0]?.title,
  ).toBe("Mobile Developer");
  expect((await get("?q=LINUX&payType=unknown")).total).toBe(1);
  expect((await get("?q=PYTHON&payType=paid")).total).toBe(2);
  expect((await get("?deadline=closed")).total).toBe(1);
  expect((await get("?verified=true&durationWeeks=12&city=Bandung")).total).toBe(1);
});

import { jobs } from "../apps/api/src/catalog";
import {
  createEntry,
  csv,
  current,
  revise,
  type Stage,
  transitions,
} from "../packages/contracts/tracker";

const firstJob = jobs[0];
if (!firstJob) throw Error("catalog fixture missing");
const time = "2026-12-21T05:00:00Z";
const entry = createEntry(firstJob, time);
it("enforces every stage transition and keeps original history immutable", () => {
  for (const from of Object.keys(transitions) as Stage[]) {
    const row = { ...entry, history: [{ seq: 1, stage: from, at: time }] };
    for (const to of Object.keys(transitions) as Stage[]) {
      const update = () => revise(row, 1, { type: "stage", stage: to }, time);
      if (transitions[from].includes(to)) {
        const next = update();
        expect(current(next)).toBe(to);
        expect(next.history.map((e) => e.seq)).toEqual([1, 2]);
        expect(next.version).toBe(2);
      } else expect(update).toThrow();
      expect(current(row)).toBe(from);
    }
  }
  expect(transitions.accepted).toEqual([]);
  expect(transitions.preparing).toEqual(["submitted"]);
});
it("rejects stale versions, backdating and writes to archived entries", () => {
  const note = { type: "note" as const, id: "test", body: "Pribadi" };
  expect(() => revise(entry, 0, note, time)).toThrow();
  expect(() => revise(entry, 1, { type: "stage", stage: "submitted" }, "2020-01-01")).toThrow();
  expect(() => revise(entry, 1, { ...note, body: " " }, time)).toThrow();
  expect(() => revise(entry, 1, { ...note, body: "x".repeat(4001) }, time)).toThrow();
  const saved = revise(entry, 1, note, time);
  const archived = revise(saved, 2, { type: "archive", archived: true }, time);
  expect(() => revise(archived, 3, note, time)).toThrow();
  const active = revise(archived, 3, { type: "archive", archived: false }, time);
  expect(active.notes).toEqual(saved.notes);
  expect(active.history).toEqual(entry.history);
});
it("quotes spreadsheet formulas and omits personal notes from CSV", () => {
  const row = revise(entry, 1, { type: "note", body: "do not export", id: "test" }, time);
  const result = csv([{ ...row, title: "  =SUM(1,2)", company: 'Studio "Test"' }]);
  expect(result).toContain("'  =SUM(1,2)");
  expect(result).toContain('Studio ""Test""');
  expect(result).not.toContain("do not export");
});

import {
  type Draft,
  duplicate,
  externalEntry,
  sourceUrl,
  validateDraft,
  wib,
} from "../packages/contracts/tracker";

const draft: Draft = {
  title: "UX Intern",
  company: "Studio Karsa",
  source: "",
  stage: "preparing",
  sent: "",
  deadline: "",
  note: "",
};
const clock = "2026-12-21T17:00:00Z";
it("validates manual input and date-only WIB boundaries", () => {
  expect(wib(clock)).toBe("2026-12-22");
  for (const sent of ["", "2026-02-29", "2026-12-23"])
    expect(validateDraft({ ...draft, stage: "submitted", sent }, clock).sent).toBeTruthy();
  expect(() => externalEntry({ ...draft, company: " " }, clock)).toThrow();
  const entry = externalEntry(
    { ...draft, deadline: "2026-12-21", stage: "submitted", sent: "2026-12-22" },
    clock,
  );
  expect(entry.external?.closesAt).toBe("2026-12-21T17:00:00.000Z");
  expect(entry.history[0]?.dateOnly).toBe(true);
  expect(csv([entry])).toContain("2026-12-22");
});
it("matches archived opportunities across tracking links and keeps separate IDs", () => {
  const original = externalEntry(
    { ...draft, source: "https://jobs.example.org/12?utm_source=test#join" },
    clock,
  );
  const rows = [{ ...original, archived: true }];
  expect(duplicate(rows, { ...draft, title: " UX   INTERN " })).toEqual(rows[0]);
  expect(
    duplicate(rows, { ...draft, title: "Other", source: "https://jobs.example.org/12" }),
  ).toEqual(rows[0]);
  expect(duplicate(rows, draft, original.id)).toBeUndefined();
  expect(externalEntry(draft, clock).id).not.toBe(original.id);
  expect(() => externalEntry(draft, clock, rows[0])).toThrow();
});
it("rejects unsafe source links and excludes links and notes from CSV", () => {
  for (const value of [
    "javascript:void(0)",
    "http://example.org",
    "https://user:key@example.org",
    "https://",
    "https://exa mple.org",
  ])
    expect(sourceUrl(value)).toBeNull();
  const row = externalEntry(
    { ...draft, source: "https://example.org/private", note: "private", title: "=value" },
    clock,
  );
  expect(csv([row])).not.toContain("private");
  expect(csv([row])).toContain("'=value");
});

import { dashboard, nextMidnight } from "../packages/contracts/dashboard";

it("uses exclusive WIB midnight and an inclusive day seven", () => {
  const before = Date.parse("2026-12-21T16:59:59.999Z");
  expect(nextMidnight(before)).toBe(before + 1);
  const rows = ["2026-12-28", "2026-12-21", "2026-12-29", "", "2026-12-22"].map((deadline) =>
    externalEntry({ ...draft, deadline }, time),
  );
  const a = dashboard(rows, [], [], before);
  expect(a.upcoming.map((t) => t.offset)).toEqual([1, 7]);
  expect(a.today).toHaveLength(1);
  const b = dashboard(rows, [], [], before + 1);
  expect(b.overdue).toHaveLength(1);
  expect(b.today).toHaveLength(1);
  expect(b.upcoming.map((t) => t.offset)).toEqual([6, 7]);
});
it("keeps bookmarks distinct from active and historical submissions, suppressing archived tasks", () => {
  const sent = revise(entry, 1, { type: "stage", stage: "submitted" }, time);
  const closed = revise(sent, 2, { type: "stage", stage: "rejected" }, time);
  const saved = [entry.id, entry.id];
  const pending = dashboard([entry], jobs, saved, Date.parse(time));
  expect(pending.upcoming).toHaveLength(1);
  expect(pending.counts).toEqual({ bookmarks: 1, submitted: 0, active: 0 });
  const result = dashboard([closed], jobs, saved, Date.parse(time));
  expect(result.counts).toEqual({ bookmarks: 1, submitted: 1, active: 0 });
  expect(result.upcoming).toHaveLength(0);
  const archived = dashboard([{ ...entry, archived: true }], jobs, saved, Date.parse(time));
  expect(archived.recent).toEqual([]);
  expect(archived.upcoming).toEqual([]);
});

import {
  reconcile,
  remindAgain,
  schedule,
  type Target,
  targets,
} from "../packages/contracts/reminders";

const start = Date.parse("2026-12-21T01:00:00Z");
const position: Target = {
  key: "app:ext-sample",
  title: "Intern",
  company: "Test",
  apply: true,
  inactive: false,
  path: "/lamaran/ext-sample",
  closes: start + 3600000,
};
it("validates WIB, duplicate times, closed positions and independent selection events", () => {
  for (const value of ["", "2026-12-21T08:00", "2026-12-21T09:00", "2027-02-29T08:30"])
    expect(() => schedule([], position, "apply", value, start)).toThrow();
  const pending = schedule([], position, "apply", "2026-12-21T08:59", start);
  expect(pending[0]?.dueAt).toBe("2026-12-21T01:59:00.000Z");
  expect(() => schedule(pending, position, "apply", "2026-12-21T08:59", start)).toThrow();
  const both = schedule(pending, position, "interview", "2026-12-21T11:00", start);
  expect(reconcile(both, [position], [], true, start + 3600000).map((r) => r.kind)).toEqual([
    "interview",
  ]);
  expect(
    reconcile(both, [{ ...position, apply: false }], [], true, start).map((r) => r.kind),
  ).toEqual(["interview"]);
  expect(reconcile(both, [{ ...position, inactive: true }], [], true, start)).toEqual([]);
});
it("replays the same occurrence after failure and ignores a stale schedule", () => {
  const job = schedule([], position, "test", "2026-12-21T08:10", start);
  const moved = schedule(job, position, "test", "2026-12-21T08:30", start, job[0]?.id);
  expect(moved[0]?.id).not.toBe(job[0]?.id);
  expect(reconcile(moved, [position], [], true, start + 600000)[0]?.firedAt).toBeNull();
  const run = () => reconcile(moved, [position], [], true, start + 1800000);
  const a = run(),
    b = run();
  expect(a[0]?.firedAt).toBeTruthy();
  expect(a).toEqual(b);
  expect(reconcile(a, [position], [], true, start + 1900000)).toEqual(a);
  expect(() =>
    schedule(a, position, "test", "2026-12-21T08:50", start + 1800000, a[0]?.id),
  ).toThrow();
});
it("waits for catalog data, respects bookmark removal and terminal stages", () => {
  const ids = [entry.id];
  const list = targets([entry], jobs, ids);
  const bookmark = list.find((t) => t.key.startsWith("job:"));
  if (!bookmark) throw Error("missing fixture");
  expect(() => schedule([], bookmark, "test", "2026-12-21T08:30", start)).toThrow();
  const pending = schedule([], bookmark, "apply", "2026-12-21T08:30", start);
  expect(reconcile(pending, [], ids, false, start + 3600000)).toEqual(pending);
  expect(reconcile(pending, [], [], false, start)).toEqual([]);
  expect(
    reconcile(
      pending,
      targets([revise(entry, 1, { type: "stage", stage: "submitted" }, time)], jobs, ids),
      ids,
      true,
      start,
    ),
  ).toEqual([]);
});

import type { DocumentPort, Grant, Stored } from "../apps/api/src/documents";
import { samplePdf } from "../apps/web/src/sample-pdf";
import { begin, inspect, limit, pin, purge, validateMeta } from "../packages/contracts/documents";

it("enforces actual bytes and fails closed on scanner errors", async () => {
  const valid = samplePdf("cv", 1);
  const max = new Uint8Array(limit);
  max.set(valid.slice(0, -6));
  max.fill(32, valid.length - 6);
  max.set(valid.slice(-6), limit - 6);
  const v = begin([], "cv", limit);
  expect((await inspect(v, max, async () => true)).state).toBe("ready");
  expect(() => validateMeta(limit + 1, "application/pdf")).toThrow();
  expect(() => validateMeta(0, "application/pdf")).toThrow();
  expect(() => validateMeta(limit, "text/plain")).toThrow();
  expect((await inspect(v, new Uint8Array(limit + 1), async () => true)).state).toBe("blocked");
  expect((await inspect(v, new Uint8Array(limit), async () => true)).state).toBe("blocked");
  expect(
    (
      await inspect(v, max, async () => {
        throw Error("offline");
      })
    ).state,
  ).toBe("blocked");
  expect(() => pin(v)).toThrow();
  expect(() => purge(v, new Set([v.id]))).toThrow();
});
it("prevents edits to external and submitted attachments", () => {
  const v = pin({ ...begin([], "cv", 123), state: "ready" });
  const action = { type: "attachments" as const, pins: [v] };
  const row = revise(entry, 1, action, time);
  const sent = revise(row, 2, { type: "stage", stage: "submitted" }, time);
  expect(sent.attachments?.[0]?.id).toBe(v.id);
  expect(() => revise(sent, 3, action, time)).toThrow();
  expect(() => revise(externalEntry(draft, time), 1, action, time)).toThrow();
});
it("keeps private document endpoints closed without a configured adapter", async () => {
  for (const route of [
    "documents",
    "documents/uploads",
    "document-versions/sample/access",
    "document-downloads/test",
  ]) {
    const url = `/api/v1/${route}`;
    const method = route === "documents" || route.endsWith("/test") ? "GET" : "POST";
    expect((await api.request(url, { method })).status).toBe(401);
    expect((await api.request(url, { method, headers }, env)).status).toBe(503);
  }
});
it("issues only owner-scoped ready downloads and rechecks expiration and revocation", async () => {
  const pdf = samplePdf("cv", 1);
  const v: Stored = {
    ...begin([], "cv", pdf.length),
    owner: "A",
    documentId: "doc",
    objectKey: "hidden",
    digest: null,
  };
  const grants = new Map<string, Grant>();
  const adapter: DocumentPort = {
    owner: async (i) => i.subject,
    list: async () => [v],
    find: async (id) => (id === v.id ? v : null),
    reserve: async () => ({ version: v, uploadUrl: "https://example.org/object" }),
    loadImmutable: async () => pdf,
    scan: async () => true,
    finish: async (id, key, state, digest) => {
      if (id !== v.id || key !== v.objectKey || v.state !== "quarantine") return false;
      v.state = state;
      v.digest = digest;
      return true;
    },
    issue: async (g) => {
      grants.set("ticket", g);
      return "ticket";
    },
    resolve: async (key) => grants.get(key) ?? null,
  };
  const app = createApp(
    async (token) => ({ issuer: env.CLERK_ISSUER, subject: token }),
    undefined,
    adapter,
  );
  const send = (url: string, who = "A", method = "POST", body = {}) =>
    app.request(
      url,
      {
        method,
        headers: {
          ...headers,
          Authorization: `Bearer ${who}`,
          "Idempotency-Key": "abcdefgh12345678",
        },
        ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
      },
      env,
    );
  const base = `/api/v1/document-versions/${v.id}`;
  const meta = { kind: "cv", bytes: pdf.length, mediaType: "application/pdf" };
  expect(
    (await send("/api/v1/documents/uploads", "A", "POST", { ...meta, owner: "B" })).status,
  ).toBe(422);
  expect((await send("/api/v1/documents/uploads", "A", "POST", meta)).status).toBe(201);
  expect((await send("/api/v1/documents/doc/versions", "B", "POST", meta)).status).toBe(404);
  expect(await (await send("/api/v1/documents", "B", "GET")).json()).toEqual({
    items: [],
    nextCursor: null,
  });
  expect((await send(`${base}/access`)).status).toBe(404);
  expect((await send(`${base}/confirm`, "B")).status).toBe(404);
  expect((await send(`${base}/confirm`)).status).toBe(200);
  expect((await send(`${base}/access`, "B")).status).toBe(404);
  const { url } = (await (await send(`${base}/access`)).json()) as { url: string };
  const ok = await send(url, "A", "GET");
  expect(ok.headers.get("Cache-Control")).toContain("no-store");
  expect(new Uint8Array(await ok.arrayBuffer())).toEqual(pdf);
  expect((await send(url, "B", "GET")).status).toBe(404);
  const ticket = grants.get("ticket");
  if (!ticket) throw Error("missing access grant");
  expect(ticket.expires - Date.now()).toBeLessThanOrEqual(60000);
  ticket.expires = Date.now();
  expect((await send(url, "A", "GET")).status).toBe(404);
  ticket.expires += 60000;
  v.state = "purged";
  expect((await send(url, "A", "GET")).status).toBe(404);
});

it("marks the original read only when scheduling another valid reminder", () => {
  const now = start + 600000;
  const items = reconcile(
    schedule([], position, "apply", "2026-12-21T08:05", start),
    [position],
    [],
    true,
    now,
  );
  const id = items[0]?.id ?? "";
  const later = "2026-12-21T08:45";
  expect(() => remindAgain(items, position, id, "2026-12-21T09:00", now)).toThrow();
  expect(() => remindAgain(items, { ...position, inactive: true }, id, later, now)).toThrow();
  const duplicate = schedule(items, position, "apply", later, now);
  expect(() => remindAgain(duplicate, position, id, later, now)).toThrow();
  expect(items[0]?.readAt).toBeNull();
  const updated = remindAgain(items, position, id, later, now);
  expect(updated).toHaveLength(2);
  expect(updated[0]?.readAt).toBe(new Date(now).toISOString());
  expect(updated[1]).toMatchObject({
    target: position.key,
    kind: "apply",
    firedAt: null,
    dueAt: "2026-12-21T01:45:00.000Z",
  });
  expect(() => remindAgain(updated, position, id, "2026-12-21T08:50", now)).toThrow();
});
