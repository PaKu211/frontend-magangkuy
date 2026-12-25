import { expect, it } from "vitest";
import { createApp } from "../apps/api/src/app";
import { catalogPage } from "../apps/api/src/catalog-store";

const issuer = "https://identity.example.org";
const api = createApp(async (subject) => ({ issuer, subject }));
const env = {
  AUTH_ENABLED: "true",
  PERSONAL_ENABLED: "true",
  CLERK_ISSUER: issuer,
  APP_ORIGIN: "https://example.org",
  DATABASE_URL: `postgres://mk_test_api:${process.env.MK_TEST_PASSWORD}@127.0.0.1:${process.env.PGPORT}/postgres`,
};
const uuid = () => crypto.randomUUID();
function request(
  path: string,
  method = "GET",
  data?: unknown,
  user = "user_A",
  key = uuid(),
  version = 1,
) {
  return api.request(
    `/api/v1/${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${user}`,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
        "If-Match": `"${version}"`,
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    },
    env,
  );
}
async function read(path: string, user = "user_A") {
  const r = await request(path, "GET", undefined, user);
  expect(r.status).toBe(200);
  return (await r.json()) as {
    data: { title: string; notes: unknown[]; submittedAt: string };
    items: unknown[];
    nextCursor: string | null;
    version: number;
  };
}
it.runIf(process.env.MK_TEST_PASSWORD)(
  "F05 account bookmarks persist across connections, reject drafts and isolate owners",
  async () => {
    const id = process.env.MK_TEST_LISTING;
    const first = await catalogPage(env.DATABASE_URL, 1);
    const second = await catalogPage(env.DATABASE_URL, 1, first.nextCursor);
    const third = await catalogPage(env.DATABASE_URL, 1, second.nextCursor);
    expect(third.nextCursor).toBeNull();
    expect(third.items[0]?.expired).toBe(true);
    expect([...first.items, ...second.items, ...third.items].map((r) => r.title).sort()).toEqual([
      "expired",
      "open",
      "other",
    ]);
    expect([...first.items, ...second.items].some((row) => row.id === id)).toBe(true);
    await expect(catalogPage(env.DATABASE_URL, 1, process.env.MK_TEST_DRAFT)).rejects.toThrow(
      "Stale catalog cursor",
    );
    const path = `me/bookmarks/${id}`;
    for (let i = 0; i < 2; i++) expect((await request(path, "PUT")).status).toBe(204);
    expect((await read("me/bookmarks")).items).toMatchObject([
      { id, title: expect.any(String), company: expect.any(String) },
    ]);
    expect((await read("me/bookmarks", "user_B")).items).toEqual([]);
    expect(await read("me/dashboard")).toMatchObject({
      counts: { bookmarks: 1, submitted: 0, active: 0 },
    });
    expect(await read("me/dashboard", "user_B")).toMatchObject({
      empty: true,
      counts: { bookmarks: 0, submitted: 0, active: 0 },
    });
    expect((await request(`me/bookmarks/${process.env.MK_TEST_DRAFT}`, "PUT")).status).toBe(404);
    for (let i = 0; i < 2; i++) expect((await request(path, "DELETE")).status).toBe(204);
    expect((await read("me/bookmarks")).items).toEqual([]);
  },
  30000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "F06–09 replays writes, serializes updates, and denies cross-account access",
  async () => {
    const body = {
      title: "Design",
      company: "Studio",
      status: "preparing",
      sourceUrl: "https://example.org/job?utm_source=test",
    };
    const create = "applications/external";
    const key = uuid();
    const send = () => request(create, "POST", body, "user_A", key);
    const [r1, r2] = await Promise.all([send(), send()]);
    expect([r1.status, r2.status]).toEqual([201, 201]);
    expect(await r1.json()).toEqual(await r2.json());
    const path = r1.headers.get("location")?.slice(8) ?? "";
    expect(path).toMatch(/^applications\//);
    expect((await request(create, "POST", { ...body, title: "Other" }, "user_A", key)).status).toBe(
      409,
    );
    expect(
      (
        await request(create, "POST", {
          ...body,
          title: "Other",
          sourceUrl: "https://example.org/job",
        })
      ).status,
    ).toBe(409);
    expect((await read("applications")).items).toHaveLength(1);
    expect((await request(path, "GET", undefined, "user_B")).status).toBe(404);
    expect((await request(path, "PATCH", { archived: true }, "user_B")).status).toBe(404);
    expect((await request(`${path}/events`, "GET", undefined, "user_B")).status).toBe(404);
    expect((await request(`${path}/notes`, "POST", { body: "Private" }, "user_B")).status).toBe(
      404,
    );
    const notes = await request(`${path}/notes`, "POST", { body: "Private" });
    expect(notes.status).toBe(201);
    const note = notes.headers.get("location")?.slice(8) ?? "";
    expect((await request(note, "PATCH", { body: "edit" }, "user_B")).status).toBe(404);
    expect((await request(note, "PATCH", { body: "updated" })).status).toBe(200);
    expect((await read(path)).data.notes).toMatchObject([{ body: "updated", version: 2 }]);
    expect((await request(note, "DELETE")).status).toBe(412);
    expect((await request(note, "DELETE", undefined, "user_A", uuid(), 2)).status).toBe(204);
    const events = `${path}/events`;
    const sent = { toStatus: "submitted", occurredAt: "2026-01-20T10:00:00+07:00" };
    const eventKey = uuid();
    expect((await read(path)).version).toBe(4);
    const stage = () => request(events, "POST", sent, "user_A", eventKey, 4);
    expect((await stage()).headers.get("etag")).toBe('"5"');
    expect((await stage()).status).toBe(200);
    expect((await read(path)).data.submittedAt).toBe("2026-01-20T03:00:00.000Z");
    expect(
      (await request(events, "POST", { toStatus: "accepted" }, "user_A", uuid(), 5)).status,
    ).toBe(409);
    expect(
      (
        await request(
          events,
          "POST",
          { toStatus: "interview", occurredAt: "2025-12-01T00:00:00Z" },
          "user_A",
          uuid(),
          5,
        )
      ).status,
    ).toBe(422);
    expect(await read("me/dashboard")).toMatchObject({
      counts: { bookmarks: 0, submitted: 1, active: 1 },
      recent: expect.arrayContaining([expect.objectContaining({ stage: "submitted" })]),
    });
    const archive = () => request(path, "PATCH", { archived: true }, "user_A", uuid(), 5);
    expect((await Promise.all([archive(), archive()])).map((r) => r.status).sort()).toEqual([
      200, 412,
    ]);
    expect((await read(events)).items).toHaveLength(2);
    expect(await read("me/dashboard")).toMatchObject({
      empty: true,
      recent: [],
      counts: { submitted: 0, active: 0 },
    });
    expect(
      (await read("applications?archived=true&kind=external&status=submitted")).items,
    ).toHaveLength(1);
    expect((await read("applications?archived=false")).items).toHaveLength(0);
    expect((await send()).headers.get("etag")).toBe('"1"');
    expect((await request(create, "POST", { ...body, confirmDuplicate: true })).status).toBe(201);
    const first = await read("applications?limit=1");
    expect(first.nextCursor).toBeTruthy();
    const second = await read(`applications?limit=1&cursor=${first.nextCursor}`);
    expect(second.items).toHaveLength(1);
    expect(second.items).not.toEqual(first.items);
    expect(second.nextCursor).toBeNull();
  },
  30000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "F06 persists submitted dates and deadline precision for an independent owner",
  async () => {
    const data = {
      title: "Design",
      company: "Studio",
      status: "submitted",
      submittedAt: "2026-01-01T00:00:00+07:00",
      closesAt: "2027-01-31T00:00:00+07:00",
      sourceZone: "Asia/Jakarta",
      precision: "date",
    };
    const r = await request("applications/external", "POST", data, "user_B");
    expect(r.status).toBe(201);
    const path = r.headers.get("location")?.slice(8) ?? "";
    expect((await read(path, "user_B")).data).toMatchObject({
      submittedAt: "2025-12-31T17:00:00.000Z",
      precision: "date",
      sourceZone: "Asia/Jakarta",
      closesAt: "2027-01-30T17:00:00.000Z",
    });
    expect((await read(`${path}/events`, "user_B")).items).toMatchObject([
      { toStatus: "submitted", occurredAt: "2025-12-31T17:00:00.000Z" },
    ]);
    expect((await request(path)).status).toBe(404);
  },
  30000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "F03–05 serves live PostgreSQL list and detail, rejects private ids",
  async () => {
    const live = { ...env, CATALOG_ENABLED: "true" };
    const get = (suffix: string) => api.request(`/api/v1/listings${suffix}`, {}, live);
    const result = await get("?q=partner%20open&mode=Hybrid&limit=1");
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      persistent: true,
      total: 1,
      items: [{ id: process.env.MK_TEST_LISTING, company: "Partner X", live: { expired: false } }],
    });
    expect((await get(`/${process.env.MK_TEST_DRAFT}`)).status).toBe(404);
    expect(await (await get(`/${process.env.MK_TEST_LISTING}`)).json()).toMatchObject({
      data: { title: "open" },
    });
  },
);

it("persists a verified campus assignment through HTTP and rejects stale revocation", async () => {
  const verified = createApp(async (subject) => ({
    issuer,
    subject,
    mfa: true as const,
    role: subject === "user_Staff" ? "company" : "campus_admin",
  }));
  const path = `/api/v1/campuses/${process.env.MK_TEST_CAMPUS}/listings/${process.env.MK_TEST_LISTING}/assignments`;
  const patch = (client: typeof api, version: number, grant: boolean, subject = "user_Admin") =>
    client.request(
      path,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${subject}`,
          "Content-Type": "application/json",
          "If-Match": `"${version}"`,
        },
        body: JSON.stringify({
          membershipId: process.env.MK_TEST_MEMBER,
          grant,
          reason: "Rotation",
        }),
      },
      { ...env, CAMPUS_ENABLED: "true", PARTNER_ENABLED: "true" },
    );
  const v = Number(process.env.MK_TEST_VERSION);
  expect((await patch(api, v, true)).status).toBe(403);
  expect((await patch(verified, v, true, "user_A")).status).toBe(403);
  const call = (path: string, user: string) =>
    verified.request(
      `/api/v1/${path}`,
      { headers: { Authorization: `Bearer ${user}` } },
      { ...env, CAMPUS_ENABLED: "true", PARTNER_ENABLED: "true" },
    );
  const staff = `campuses/${process.env.MK_TEST_CAMPUS}/staffing`;
  const candidates = `partner/listings/${process.env.MK_TEST_LISTING}/candidates`;
  expect((await call(staff, "user_Staff")).status).toBe(403);
  expect(await (await call(staff, "user_Admin")).json()).toMatchObject({
    staffing: expect.arrayContaining([
      expect.objectContaining({ id: process.env.MK_TEST_LISTING }),
    ]),
  });
  expect((await call(candidates, "user_Staff")).status).toBe(404);
  const granted = await patch(verified, v, true);
  expect(await granted.json()).toMatchObject({ status: "granted", version: v + 1 });
  const list = (await (await call(candidates, "user_Staff")).json()) as {
    items: { id: string; stage: string }[];
  };
  expect(list.items).toHaveLength(1);
  expect(list.items[0]).not.toHaveProperty("owner_id");
  expect(await (await call("applications", "user_Owner")).json()).toMatchObject({
    items: [{ id: list.items[0]?.id, status: list.items[0]?.stage }],
  });
  expect(await (await call("partner/assigned", "user_Staff")).json()).toMatchObject({
    items: [{ id: process.env.MK_TEST_LISTING }],
  });
  expect((await patch(verified, v, false)).status).toBe(412);
  expect((await patch(verified, v + 1, true)).status).toBe(409);
  expect(await (await patch(verified, v + 1, false)).json()).toMatchObject({
    status: "revoked",
    version: v + 2,
  });
  expect((await call(candidates, "user_Staff")).status).toBe(404);
  expect(await (await call("partner/assigned", "user_Staff")).json()).toEqual({ items: [] });
});

it.runIf(process.env.MK_TEST_PASSWORD)(
  "submits a pinned CV, replays safely and publishes one recruiter decision to the student",
  async () => {
    const op = (path: string, user: string, key: string, data: object, enabled = true) =>
      api.request(
        `/api/v1/${path}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${user}`,
            "Content-Type": "application/json",
            "If-Match": '"1"',
            "Idempotency-Key": key,
          },
          body: JSON.stringify(data),
        },
        { ...env, PARTNER_ENABLED: "true", INTERNAL_DEMO_ENABLED: String(enabled) },
      );
    const data = {
      listingId: process.env.MK_TEST_OTHER,
      documentVersionIds: [process.env.MK_TEST_CV],
      confirmed: true,
      consentVersion: "sim-1",
    };
    const key = uuid(),
      path = "applications/internal",
      student = "user_Applicant";
    expect((await op(path, student, key, data, false)).status).toBe(503);
    expect((await op(path, student, key, { ...data, confirmed: false })).status).toBe(422);
    expect((await op(path, "user_Owner", key, data)).status).toBe(403);
    const first = await op(path, student, key, data);
    expect(first.status).toBe(201);
    const receipt = (await first.json()) as { id: string; version: number };
    expect(await (await op(path, student, key, data)).json()).toEqual(receipt);
    expect((await op(path, student, uuid(), data)).status).toBe(409);
    const decision = uuid(),
      url = `applications/${receipt.id}/events`;
    expect((await op(url, "user_Staff", decision, { toStatus: "screening" })).status).toBe(404);
    for (let i = 0; i < 2; i++)
      expect(
        await (await op(url, "user_Interviewer", decision, { toStatus: "screening" })).json(),
      ).toMatchObject({ id: receipt.id, version: 2 });
    expect((await read(url, student)).items).toHaveLength(2);
    expect((await read("applications", student)).items).toMatchObject([
      { id: receipt.id, status: "screening" },
    ]);
  },
  30000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T08 groups exclusive midnight deadlines by database time in WIB",
  async () => {
    const user = "user_Agenda";
    const dashboard = async () => (await request("me/dashboard", "GET", undefined, user)).json();
    const { todayDate } = await dashboard();
    for (const day of [-1, 0, 7, 8]) {
      const closesAt = new Date(
        Date.parse(`${todayDate}T00:00:00+07:00`) + (day + 1) * 86400000,
      ).toISOString();
      const res = await request(
        "applications/external",
        "POST",
        { title: `T${day}`, company: "Demo", status: "preparing", precision: "date", closesAt },
        user,
      );
      expect(res.status).toBe(201);
    }
    expect(await dashboard()).toMatchObject({
      overdue: [{ title: "T-1" }],
      today: [{ title: "T0" }],
      upcoming: [{ title: "T7" }],
      counts: { submitted: 0, active: 0 },
    });
    expect(JSON.stringify(await read("me/dashboard", "user_B"))).not.toContain("T-1");
  },
);

import { deliverReminders } from "../apps/api/src/document-maintenance";

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T10 two scheduled workers and inbox replay deliver once; reschedule and owners stay isolated",
  async () => {
    const user = "user_Agenda";
    const created = await request(
      "applications/external",
      "POST",
      { title: "Reminder", company: "Demo", status: "preparing" },
      user,
    );
    const applicationId = (await created.json()).data.id;
    const input = {
      applicationId,
      kind: "apply",
      channel: "in_app",
      zone: "Asia/Jakarta",
      dueAt: new Date(Date.now() + 60000).toISOString(),
    };
    const inbox = async (actor = user) =>
      (await request("notifications", "GET", undefined, actor)).json();
    expect((await request("reminders", "POST", input, "user_B")).status).toBe(404);
    const first = await request("reminders", "POST", input, user);
    expect(first.status).toBe(201);
    expect((await request("reminders", "POST", input, user)).status).toBe(409);
    const path = `reminders/${(await first.json()).id}`;
    expect((await request(path, "DELETE", undefined, "user_B")).status).toBe(404);
    expect((await request(path, "PATCH", { ...input, applicationId: uuid() }, user)).status).toBe(
      404,
    );
    expect((await inbox()).scheduled).toHaveLength(1);
    const dueAt = new Date(Date.now() + 1500).toISOString();
    expect((await request(path, "PATCH", { ...input, dueAt }, user)).status).toBe(200);
    expect((await request(path, "DELETE", undefined, user)).status).toBe(404);
    await new Promise((resolve) => setTimeout(resolve, 1600));
    const worker = () =>
      deliverReminders({
        REMINDERS_ENABLED: "true",
        CLEANUP_DATABASE_URL: env.DATABASE_URL.replace("mk_test_api:", "mk_test_cleanup:"),
      });
    expect((await Promise.all([worker(), worker()])).sort()).toEqual([0, 1]);
    expect(await worker()).toBe(0);
    const result = await inbox();
    expect(result.scheduled).toEqual([]);
    expect(result.notifications).toHaveLength(1);
    expect((await inbox("user_B")).notifications).toEqual([]);
    const readPath = `notifications/${result.notifications[0].id}/read`;
    expect((await request(readPath, "PUT", undefined, "user_B")).status).toBe(404);
    for (let i = 0; i < 2; i++)
      expect((await request(readPath, "PUT", undefined, user)).status).toBe(204);
    const pending = await request("reminders", "POST", input, user);
    expect(pending.status).toBe(201);
    expect(
      (await request(`applications/${applicationId}`, "PATCH", { archived: true }, user)).status,
    ).toBe(200);
    expect((await inbox()).scheduled).toEqual([]);
    expect((await request("reminders", "POST", input, user)).status).toBe(404);
    expect((await inbox()).notifications[0].readAt).toBeTruthy();
  },
  15000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T11 private exports and erasure receipts are owner-scoped and replayable",
  async () => {
    const verified = createApp(async (subject) => ({ issuer, subject, reverified: true }));
    const base = "/api/v1/me/privacy-requests";
    const call = (user: string, path = "", input?: object, key = uuid()) =>
      verified.request(
        base + path,
        {
          method: input || path.endsWith("/download") ? "POST" : "GET",
          headers: {
            Authorization: `Bearer ${user}`,
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          ...(input ? { body: JSON.stringify(input) } : {}),
        },
        env,
      );
    const key = uuid();
    const erase = { kind: "erase", confirm: true };
    const results = await Promise.all([
      call("user_A", "", erase, key),
      call("user_A", "", erase, key),
    ]);
    const ids = await Promise.all(
      results.map(async (r) => {
        expect(r.status).toBe(202);
        const { data } = await r.json();
        expect(data.state).toBe("pending");
        return data.id;
      }),
    );
    expect(new Set(ids).size).toBe(1);
    expect((await call("user_B", `/${ids[0]}`)).status).toBe(404);
    expect((await call("user_A", "", { kind: "export", format: "csv" }, key)).status).toBe(409);
    for (const format of ["csv", "json"]) {
      const receipt = await call("user_A", "", { kind: "export", format });
      expect(receipt.status).toBe(202);
      const { data } = await receipt.json();
      const path = `/${data.id}/download`;
      expect((await call("user_B", path)).status).toBe(404);
      const download = await call("user_A", path);
      expect(download.status).toBe(200);
      expect(download.headers.get("cache-control")).toContain("no-store");
      expect(download.headers.get("content-disposition")).toContain(`magangkuy.${format}`);
      const content = await download.text();
      expect(content).not.toMatch(
        /user_A|object_key|shared_profile|actor_id|owner_id|content_digest/,
      );
      if (format === "json") expect(JSON.parse(content)).toHaveProperty("notes");
      else expect(content).toContain('"Posisi"');
    }
  },
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T17–18 protects reporters, restricts resolution and suppresses small cohorts",
  async () => {
    const campus = process.env.MK_TEST_CAMPUS;
    const listing = process.env.MK_TEST_LISTING;
    const call = (subject: string, path: string, method = "GET", body?: object, mfa = true) =>
      createApp(async () => ({
        issuer,
        subject,
        role: subject === "user_Admin" ? "campus_admin" : "student",
        ...(mfa ? { mfa: true as const } : {}),
      })).request(
        `/api/v1/${path}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${subject}`,
            "If-Match": '"1"',
            "Content-Type": "application/json",
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        { ...env, CAMPUS_ENABLED: "true", PARTNER_ENABLED: "true" },
      );
    const report = () =>
      call("user_Owner", `listings/${listing}/reports`, "POST", {
        category: "Informasi tidak akurat",
        details: "Keterangan sintetis",
      });
    const initial = await report();
    expect(initial.status).toBe(201);
    const { id } = await initial.json();
    expect((await report()).status).toBe(409);
    const queue = `campuses/${campus}/queue`;
    expect((await call("user_Owner", queue)).status).toBe(403);
    expect((await call("user_Admin", queue, "GET", undefined, false)).status).toBe(403);
    const visible = await (await call("user_Admin", queue)).json();
    expect(visible.reports).toContainEqual(expect.objectContaining({ id, version: 1 }));
    expect(JSON.stringify(visible)).not.toMatch(/reporter|user_Owner|ownerId/);
    const resolve = (actor: string) =>
      call(actor, `reports/${id}`, "PATCH", { reason: "Ditinjau" });
    expect((await resolve("user_Owner")).status).toBe(403);
    expect((await resolve("user_Admin")).status).toBe(200);
    expect((await resolve("user_Admin")).status).toBe(412);
    const summary = `campuses/${campus}/summary?from=2025-01-01&to=2099-01-01`;
    expect((await call("user_Owner", summary)).status).toBe(403);
    expect(await (await call("user_Admin", summary)).json()).toEqual({ participantCount: null });
  },
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T14 verified company drafts need independent campus approval and material edits return to draft",
  async () => {
    const recruiter = "user_Interviewer",
      admin = "user_Admin";
    const client = createApp(async (subject) => ({
      issuer,
      subject,
      role: subject === admin ? "campus_admin" : "company",
      mfa: true as const,
    }));
    const call = (
      user: string,
      path: string,
      method = "GET",
      body?: object,
      version = 1,
      key = uuid(),
    ) =>
      client.request(
        `/api/v1/${path}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${user}`,
            "Content-Type": "application/json",
            "If-Match": `"${version}"`,
            "Idempotency-Key": key,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        { ...env, INTERNAL_DEMO_ENABLED: "false", CAMPUS_ENABLED: "true", PARTNER_ENABLED: "true" },
      );
    const campus = process.env.MK_TEST_CAMPUS;
    const drafts = await (await call(recruiter, "partner/drafts")).json();
    const scope = drafts.scopes.find((s: { campus: string }) => s.campus === campus);
    expect(scope).toBeTruthy();
    const data = {
      title: "Data QA",
      city: "Bandung",
      mode: "Hybrid",
      weeks: 12,
      pay: "Diskusi",
      description: "Tugas",
      requirements: "Syarat",
      deadline: "2099-01-01",
    };
    const key = uuid();
    const create = () =>
      call(recruiter, "partner/listings", "POST", { org: scope.org, campus, data }, 1, key);
    const first = await create();
    expect(first.status).toBe(201);
    const { id } = await first.json();
    expect(await (await create()).json()).toEqual({ id, version: 1 });
    const path = `partner/listings/${id}`;
    expect((await call(recruiter, `${path}/submit`, "POST", {})).status).toBe(200);
    const queue = `campuses/${campus}/reviews`;
    const decision = { listingId: id, decision: "published", reason: "Diperiksa" };
    expect((await call(recruiter, queue, "POST", decision, 2)).status).toBe(403);
    expect(await (await call(admin, queue)).json()).toMatchObject({ items: [{ id, version: 2 }] });
    expect((await call(admin, queue, "POST", decision, 1)).status).toBe(412);
    expect((await call(admin, queue, "POST", decision, 2)).status).toBe(200);
    expect(
      (await call(recruiter, path, "PATCH", { data: { ...data, title: "Ralat" } }, 3)).status,
    ).toBe(200);
    expect((await (await call(recruiter, "partner/drafts")).json()).listings).toContainEqual(
      expect.objectContaining({ id, state: "draft", version: 4 }),
    );
    expect((await call(recruiter, `${path}/submit`, "POST", {}, 4)).status).toBe(200);
    expect(
      (await call(admin, queue, "POST", { ...decision, decision: "returned" }, 5)).status,
    ).toBe(200);
    expect((await (await call(recruiter, "partner/drafts")).json()).listings).toContainEqual(
      expect.objectContaining({ id, state: "returned", reason: "Diperiksa" }),
    );
  },
  30000,
);

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T18 publication JSON reaches native functions as objects and withdrawal removes the public item",
  async () => {
    const client = createApp(async (subject) => ({
      issuer,
      subject,
      role: "campus_admin",
      mfa: true as const,
    }));
    const bindings = { ...env, CAMPUS_ENABLED: "true" };
    const publish = (input: object) =>
      client.request(
        `/api/v1/campuses/${process.env.MK_TEST_CAMPUS}/publications`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer user_Admin",
            "Content-Type": "application/json",
            "Idempotency-Key": uuid(),
          },
          body: JSON.stringify(input),
        },
        bindings,
      );
    const original = { kind: "announcement", title: "Uji", body: "Isi", reason: "Sintetis" };
    const created = await publish(original);
    expect(created.status).toBe(201);
    const { id } = await created.json();
    const update = await publish({ ...original, id, version: 1, kind: "correct", title: "Ralat" });
    expect(await update.json()).toEqual({ id, version: 2 });
    const list = async () => (await client.request("/api/v1/announcements", {}, bindings)).json();
    expect(await list()).toMatchObject({ items: [{ id, title: "Ralat" }] });
    expect((await publish({ id, version: 2, kind: "withdraw", reason: "Selesai" })).status).toBe(
      201,
    );
    expect(await list()).toEqual({ items: [] });
  },
);
