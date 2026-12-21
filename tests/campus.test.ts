import { expect, it } from "vitest";
import { createApp } from "../apps/api/src/app";
import type { CampusPort } from "../apps/api/src/campus";
import { actor, seed } from "../apps/web/src/partner-store";
import {
  type CampusWorkspace,
  campusView,
  categories,
  moderate,
  reportListing,
} from "../packages/contracts/campus";
import { type Actor, Denied } from "../packages/contracts/partner";

const admin: Actor = {
  id: "admin",
  campus: "campus",
  role: "moderator",
  mfa: true,
  campusAdmin: true,
  docs: [],
  memberships: [],
};
const student = actor(true);
const reason = "Bukti diperiksa";
it("T17 keeps a single receipt, protects reporter and scopes the entire audit", () => {
  const send = (w: CampusWorkspace) => reportListing(w, student, "web", categories[0], "Contoh");
  const w = send(seed());
  expect(() => send(w)).toThrow(Denied);
  expect(() => reportListing(seed(), student, "ops", categories[0], "Contoh")).toThrow(Denied);
  expect(() => reportListing(seed(), student, "web", "invalid", "")).toThrow(Denied);
  const view = campusView(w, admin);
  expect(view.reports[0]).not.toHaveProperty("reporter");
  expect(view.positions[0]).not.toHaveProperty("assigned");
  expect(() => campusView(w, actor(false))).toThrow(Denied);
  const op = { type: "resolve", id: view.reports[0]?.id ?? "", version: 1, reason } as const;
  const next = moderate(w, admin, op);
  expect(w.reports?.[0]?.state).toBe("open");
  expect(next.reports?.[0]?.state).toBe("resolved");
  expect(() => moderate(next, admin, op)).toThrow(Denied);
  for (const a of [
    { ...admin, campus: "other" },
    { ...admin, memberships: ["karsa"] },
  ]) {
    expect(campusView(next, a)).toMatchObject({ reports: [], audit: [] });
    expect(() => moderate(w, a, op)).toThrow(Denied);
  }
});
it("T18 blocks self changes, suspended members, missing MFA and unauthorized verification", () => {
  const w: CampusWorkspace = seed();
  const op = { type: "member", id: "member-1", state: "suspended", version: 1, reason } as const;
  const next = moderate(w, admin, op);
  expect(() => campusView(next, { ...admin, id: "moderator-contoh" })).toThrow(Denied);
  for (const a of [
    { ...admin, mfa: false },
    { ...admin, campusAdmin: false },
    { ...admin, campus: "elsewhere" },
    { ...admin, id: "moderator-contoh" },
  ])
    expect(() => moderate(w, a, op)).toThrow(Denied);
  const suspend = {
    type: "verify",
    id: "karsa",
    expected: "verified",
    status: "suspended",
    reason,
  } as const;
  expect(() => moderate(w, { ...admin, campusAdmin: false }, suspend)).toThrow(Denied);
  const closed = moderate(w, admin, suspend);
  expect(closed.positions.every((p) => p.state === "closed")).toBe(true);
  expect(() => moderate(closed, admin, suspend)).toThrow(Denied);
  expect(() => moderate(w, admin, { ...suspend, reason: " " })).toThrow(Denied);
  expect(
    moderate(w, admin, { type: "review", id: "ops", decision: "published", version: 2, reason })
      .reviews,
  ).toHaveLength(1);
});
it("T18 counts distinct applicants in scope and suppresses groups below five", () => {
  const w = seed();
  const first = w.submissions[0];
  if (!first) throw Error("Missing fixture");
  w.submissions.push({ ...first, id: "duplicate" });
  expect(campusView(w, admin).participantCount).toBeNull();
  w.submissions.push({ ...first, id: "new", owner: "new" });
  expect(campusView(w, admin).participantCount).toBe(5);
  expect(campusView(w, admin, { from: 0, until: 1 }).participantCount).toBeNull();
  expect(campusView(w, { ...admin, campus: "other" }).participantCount).toBeNull();
});
it("T17–18 validates HTTP input, campus scope, role, flags and versions", async () => {
  let w: CampusWorkspace = seed();
  const port: CampusPort = {
    async transaction(identity, _scope, run) {
      const result = run(w, identity.subject === "student" ? student : admin, Date.now());
      w = result.workspace;
      return result.value;
    },
  };
  const api = createApp(
    async (subject) => ({ issuer: "https://example.org", subject }),
    undefined,
    undefined,
    undefined,
    undefined,
    port,
  );
  const env = {
    AUTH_ENABLED: "true",
    PARTNER_ENABLED: "true",
    CAMPUS_ENABLED: "true",
    APP_ORIGIN: "https://example.org",
    CLERK_ISSUER: "https://example.org",
  };
  const request = (path: string, user = "admin", method = "GET", body?: unknown, tag?: string) =>
    api.request(
      `/api/v1/${path}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${user}`,
          "Content-Type": "application/json",
          ...(tag ? { "If-Match": tag } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
      env,
    );
  const queue = "campuses/campus/queue";
  env.CAMPUS_ENABLED = "false";
  expect((await request(queue)).status).toBe(503);
  env.CAMPUS_ENABLED = "true";
  expect((await request(queue, "student")).status).toBe(403);
  expect((await request("campuses/foreign/queue")).status).toBe(403);
  const send = (extra = {}) =>
    request("listings/web/reports", "student", "POST", {
      category: categories[0],
      details: "Contoh",
      ...extra,
    });
  expect((await send({ reporter: "other" })).status).toBe(422);
  const res = await send();
  expect(res.status).toBe(201);
  const { id } = (await res.json()) as { id: string };
  expect(id).toBeTruthy();
  expect((await send()).status).toBe(409);
  const q = await request(queue);
  expect(q.headers.get("Cache-Control")).toContain("no-store");
  expect(await q.text()).not.toMatch(/reporter|submissions|files|assigned/);
  const assign = (tag: string) =>
    request(
      "campuses/campus/listings/web/assignments",
      "admin",
      "PATCH",
      { membershipId: "karsa-1", grant: false, reason },
      tag,
    );
  expect((await assign('"3"')).status).toBe(200);
  expect((await assign('"3"')).status).toBe(412);
  const resolve = (tag?: string) => request(`reports/${id}`, "admin", "PATCH", { reason }, tag);
  expect((await resolve()).status).toBe(428);
  expect((await resolve('"2"')).status).toBe(412);
  expect((await resolve('"1"')).status).toBe(200);
  expect(
    await (await request("campuses/campus/summary?from=2020-01-01&to=2099-12-31")).json(),
  ).toEqual({ participantCount: null });
});
it("restricts assignment by org, admin authority and active recruiter membership", () => {
  const p = {
    type: "assignment",
    membershipId: "karsa-2",
    id: "design",
    grant: true,
    version: 3,
    reason,
  } as const;
  const w = seed();
  for (const a of [
    { ...admin, campusAdmin: false },
    { ...admin, mfa: false },
    { ...admin, id: "second" },
    { ...admin, campus: "outside" },
    { ...admin, memberships: ["karsa"] },
  ])
    expect(() => moderate(w, a, p)).toThrow(Denied);
  expect(() => moderate(w, admin, { ...p, membershipId: "ruang-1" })).toThrow(Denied);
  expect(() => moderate(w, admin, { ...p, reason: " " })).toThrow(Denied);
  const inactive = { ...w, recruiters: (w.recruiters ?? []).map((r) => ({ ...r, active: false })) };
  expect(() => moderate(inactive, admin, p)).toThrow(Denied);
  const result = moderate(w, admin, p);
  expect(result.positions[0]?.assigned).toEqual(["recruiter", "second"]);
  expect(() => moderate(result, admin, p)).toThrow(Denied);
});
