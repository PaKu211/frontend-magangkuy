import { expect, it } from "vitest";
import { createApp } from "../apps/api/src/app";
import { personalRoutes } from "../apps/api/src/personal";
import { externalInput } from "../packages/contracts/personal";

const env = {
  AUTH_ENABLED: "true",
  PERSONAL_ENABLED: "true",
  APP_ORIGIN: "https://example.org",
  CLERK_ISSUER: "https://issuer.example.org",
  DATABASE_URL: "unused",
};
const headers = {
  Authorization: "Bearer example",
  "Content-Type": "application/json",
  "Idempotency-Key": crypto.randomUUID(),
};
const app = personalRoutes(
  async (subject, issuer) => ({ subject, issuer }),
  false,
  async () => {
    throw Error("private failure");
  },
);
const url = "/applications/external";
const data = { title: "Frontend", company: "Studio", status: "preparing" };
it("personal endpoints fail closed and do not disclose adapter exceptions", async () => {
  const path = "/api/v1/me/bookmarks";
  const api = createApp(async () => {
    throw Error("invalid session");
  });
  expect((await api.request(path, {}, env)).status).toBe(401);
  expect((await api.request(path, { headers }, { ...env, PERSONAL_ENABLED: "false" })).status).toBe(
    503,
  );
  expect((await api.request(path, { headers }, env)).status).toBe(401);
  const fail = await app.request("/me/bookmarks", { headers }, env);
  expect(fail.status).toBe(503);
  expect(fail.headers.get("Cache-Control")).toContain("no-store");
  expect(await fail.text()).not.toContain("private failure");
  expect(
    (
      await app.request(
        url,
        { method: "POST", headers: { ...headers, Origin: "https://other.example.org" } },
        env,
      )
    ).status,
  ).toBe(403);
});
it("F06 matches the documented date boundary and validates ownership, times and sources", () => {
  expect(
    externalInput.safeParse({
      ...data,
      sourceUrl: "https://example.org/intern",
      closesAt: "2027-01-31T00:00:00+07:00",
      precision: "date",
      sourceZone: "Asia/Jakarta",
    }).success,
  ).toBe(true);
  for (const fields of [
    { status: "submitted" },
    { ownerId: crypto.randomUUID() },
    { precision: "date", closesAt: "bad" },
    { sourceUrl: "javascript:alert(1)" },
    { sourceUrl: "https://user:pass@example.org/" },
    { status: "submitted", submittedAt: "2999-01-01T00:00:00Z" },
    { status: "preparing", submittedAt: "2020-01-01T00:00:00Z" },
  ])
    expect(externalInput.safeParse({ ...data, ...fields }).success).toBe(false);
});
it("rejects malformed writes, untrusted fields, repeated filters and missing preconditions", async () => {
  const post = (body: string, h: Record<string, string> = headers) =>
    app.request(url, { method: "POST", body, headers: h }, env);
  expect((await post("{")).status).toBe(400);
  expect((await post("{}", { ...headers, "Content-Type": "text/plain" })).status).toBe(415);
  expect((await post("{}", { ...headers, "Idempotency-Key": "" })).status).toBe(400);
  expect((await post(JSON.stringify({ ...data, kind: "internal" }))).status).toBe(422);
  expect((await post("x".repeat(32001))).status).toBe(413);
  const path = `/applications/${crypto.randomUUID()}`;
  expect((await app.request(path, { method: "PATCH", headers, body: "{}" }, env)).status).toBe(428);
  for (const query of [
    "limit=51",
    "status=preparing&status=submitted",
    "owner=other",
    "cursor=invalid",
  ]) {
    expect((await app.request(`/applications?${query}`, { headers }, env)).status).toBe(422);
  }
});

it("F08 rejects anonymous requests and client-selected dashboard owners", async () => {
  const path = "/me/dashboard";
  expect((await app.request(path, {}, env)).status).toBe(401);
  expect((await app.request(`${path}?owner=user_B`, { headers }, env)).status).toBe(422);
  const off = await app.request(path, { headers }, { ...env, PERSONAL_ENABLED: "false" });
  expect(off.status).toBe(503);
  expect(off.headers.get("cache-control")).toContain("no-store");
});

it("F10 validates future schedules and never accepts a supplied owner or email delivery", async () => {
  const valid = {
    kind: "apply",
    listingId: crypto.randomUUID(),
    zone: "Asia/Jakarta",
    channel: "in_app",
    dueAt: new Date(Date.now() + 60000).toISOString(),
  };
  for (const patch of [
    { channel: "email" },
    { ownerId: crypto.randomUUID() },
    { dueAt: "2020-01-01T00:00:00Z" },
    { applicationId: crypto.randomUUID() },
    { kind: "interview" },
    { zone: "UTC" },
  ]) {
    expect(
      (
        await app.request(
          "/reminders",
          { method: "POST", headers, body: JSON.stringify({ ...valid, ...patch }) },
          env,
        )
      ).status,
    ).toBe(422);
  }
  expect((await app.request("/notifications", {}, env)).status).toBe(401);
});

it("F11 refuses stale verification, unconfirmed erasure, extra owner and unknown format", async () => {
  const path = "/me/privacy-requests";
  const post = (body: unknown) =>
    app.request(path, { method: "POST", headers, body: JSON.stringify(body) }, env);
  for (const body of [
    { kind: "erase" },
    { kind: "erase", confirm: false },
    { kind: "erase", confirm: true, ownerId: crypto.randomUUID() },
    { kind: "export", format: "pdf" },
  ]) {
    expect((await post(body)).status).toBe(422);
  }
  for (const body of [
    { kind: "erase", confirm: true },
    { kind: "export", format: "csv" },
  ]) {
    const res = await post(body);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "REVERIFICATION_REQUIRED" } });
  }
  expect(
    (await app.request(`${path}/${crypto.randomUUID()}/download`, { method: "POST", headers }, env))
      .status,
  ).toBe(403);
  expect((await app.request(path, {}, env)).status).toBe(401);
});
