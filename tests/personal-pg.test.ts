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
    expect((await read("me/bookmarks")).items).toMatchObject([{ id }]);
    expect((await read("me/bookmarks", "user_B")).items).toEqual([]);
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
    const archive = () => request(path, "PATCH", { archived: true }, "user_A", uuid(), 5);
    expect((await Promise.all([archive(), archive()])).map((r) => r.status).sort()).toEqual([
      200, 412,
    ]);
    expect((await read(events)).items).toHaveLength(2);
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
  const verified = createApp(async (subject) => ({ issuer, subject, mfa: true as const }));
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
        { ...env, PARTNER_ENABLED: "true", RECRUITMENT_ENABLED: String(enabled) },
      );
    const data = {
      listingId: process.env.MK_TEST_OTHER,
      documentVersionIds: [process.env.MK_TEST_CV],
      confirmed: true,
      consentVersion: "application-v1",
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
  "recruitment across company, moderator, assigned recruiter and student",
  async () => {
    const verified = createApp(async (subject) => ({ issuer, subject, mfa: true as const }));
    const admin = "user_Admin",
      staff = "user_Staff",
      student = "user_Owner";
    const call = (
      user: string,
      body?: object,
      path = "recruitment",
      version = 1,
      key = uuid(),
      client = verified,
    ) =>
      client.request(
        `/api/v1/${path}`,
        {
          method: !body ? "GET" : path.endsWith("assignments") ? "PATCH" : "POST",
          headers: {
            Authorization: `Bearer ${user}`,
            "Content-Type": "application/json",
            "If-Match": `"${version}"`,
            "Idempotency-Key": key,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        { ...env, CAMPUS_ENABLED: "true", PARTNER_ENABLED: "true", RECRUITMENT_ENABLED: "true" },
      );
    const board = async (user: string) => {
      const res = await call(user);
      expect(res.status).toBe(200);
      return (await res.json()) as import("../packages/contracts/partner").RecruitmentBoard;
    };
    const partner = (await board(staff)).partners[0];
    if (!partner) throw Error("missing partner");
    const data = {
      action: "send",
      companyId: partner.companyId,
      campusId: partner.campusId,
      title: "Frontend engineer",
      city: "Serpong",
      mode: "hybrid",
      weeks: 12,
      description: "Build software",
      requirements: "React",
      deadline: "2099-01-02",
    };
    expect((await call(student, data)).status).toBe(403);
    expect((await call(staff, { ...data, role: "campus_admin" })).status).toBe(422);
    const key = uuid();
    const create = () => call(staff, data, "recruitment", 1, key);
    const first = await create();
    expect(first.status).toBe(200);
    const { id } = (await first.json()) as { id: string };
    expect(await (await create()).json()).toEqual({ id, version: 1 });
    expect((await board(student)).jobs.some((j) => j.id === id)).toBe(false);
    expect((await board(admin)).jobs.find((j) => j.id === id)?.canReview).toBe(true);
    const review = {
      action: "review",
      id,
      version: 1,
      decision: "returned",
      reason: "Clarify duties",
    };
    expect((await call(staff, review)).status).toBe(403);
    expect((await call(admin, review, "recruitment", 1, uuid(), api)).status).toBe(403);
    expect((await call(admin, review)).status).toBe(200);
    expect((await board(staff)).jobs.find((j) => j.id === id)?.reason).toBe(review.reason);
    const { companyId, campusId, ...fields } = data;
    expect(
      (await call(staff, { ...fields, id, version: 2, description: "Build accessible UI" })).status,
    ).toBe(200);
    expect((await call(admin, review)).status).toBe(412);
    expect(
      (await call(admin, { ...review, version: 3, decision: "published", reason: "Approved" }))
        .status,
    ).toBe(200);
    const candidates = `partner/listings/${id}/candidates`;
    expect((await call(staff, undefined, candidates)).status).toBe(404);
    expect(
      (
        await call(
          admin,
          { membershipId: process.env.MK_TEST_MEMBER, grant: true, reason: "Interview" },
          `campuses/${campusId}/listings/${id}/assignments`,
          4,
        )
      ).status,
    ).toBe(200);
    const job = (await board(student)).jobs.find((j) => j.id === id);
    if (!job) throw Error("missing listing");
    expect(job.canApply).toBe(true);
    const receipt = await call(
      student,
      {
        listingId: id,
        documentVersionIds: [process.env.MK_TEST_CV_A],
        confirmed: true,
        consentVersion: "application-v1",
      },
      "applications/internal",
      job.version,
    );
    expect(receipt.status).toBe(201);
    const application = (await receipt.json()) as { id: string };
    expect((await board(student)).jobs.find((j) => j.id === id)?.canApply).toBe(false);
    expect(await (await call(staff, undefined, candidates)).json()).toMatchObject({
      items: [{ id: application.id, stage: "submitted" }],
    });
    let stored = "synthetic";
    const getCv = (user: string) =>
      verified.request(
        `/api/v1/candidate-cvs/${application.id}/${process.env.MK_TEST_CV_A}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${user}`, "CF-Connecting-IP": "192.0.2.10" },
        },
        {
          ...env,
          PARTNER_ENABLED: "true",
          RECRUITMENT_ENABLED: "true",
          DOCUMENTS_ENABLED: "true",
          DOCUMENT_RATE_SECRET: uuid(),
          PDF_SCANNER: { fetch: async () => Response.json({ clean: true }) },
          PRIVATE_DOCUMENTS: {
            get: async () => ({
              size: 9,
              arrayBuffer: async () => new TextEncoder().encode(stored).buffer,
            }),
            put: async () => null,
            delete: async () => {},
          },
        },
      );
    expect((await getCv(student)).status).toBe(404);
    expect((await getCv("user_Interviewer")).status).toBe(404);
    expect(await (await getCv(staff)).text()).toBe("synthetic");
    stored = "tamper123";
    expect((await getCv(staff)).status).toBe(404);
    stored = "synthetic";
    const events = `applications/${application.id}/events`;
    expect((await call(staff, { toStatus: "offered" }, events)).status).toBe(200);
    expect((await call(student, { toStatus: "accepted" }, events, 2)).status).toBe(200);
    expect((await getCv(staff)).status).toBe(404);
    expect(await (await call(staff, undefined, candidates)).json()).toMatchObject({
      items: [{ stage: "accepted" }],
    });
  },
  30000,
);
