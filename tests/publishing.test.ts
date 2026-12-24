import { expect, it } from "vitest";
import { publishingRoutes } from "../apps/api/src/publishing";
import type { publishingStore } from "../apps/api/src/publishing-store";
import type { Identity } from "../apps/api/src/session";

const campus = "00000000-0000-4000-8000-000000000001";
const key = "00000000-0000-4000-8000-000000000002";
const env = {
  AUTH_ENABLED: "true",
  CAMPUS_ENABLED: "true",
  DATABASE_URL: "unused",
  APP_ORIGIN: "https://app.example.org",
  CLERK_ISSUER: "https://identity.example.org",
};
const input = {
  kind: "announcement",
  title: "Magang",
  body: "Informasi sintetis",
  reason: "Pengumuman disetujui",
};
const headers = {
  Authorization: "Bearer synthetic",
  "Content-Type": "application/json",
  "Idempotency-Key": key,
};
it("requires admin role, MFA, valid body, origin and idempotency before invoking persistence", async () => {
  let calls = 0;
  let identity: Identity = {
    issuer: env.CLERK_ISSUER,
    subject: "user_Test",
    role: "campus_admin",
    mfa: true,
  };
  const store: typeof publishingStore = async () => {
    calls++;
    return { id: key, version: 1 };
  };
  const app = publishingRoutes(async () => identity, store);
  const send = (body: unknown = input, h = headers, config = env) =>
    app.request(
      `/campuses/${campus}/publications`,
      { method: "POST", headers: h, body: JSON.stringify(body) },
      config,
    );
  expect((await send(input, { ...headers, Authorization: "" })).status).toBe(401);
  expect((await send(input, headers, { ...env, CAMPUS_ENABLED: "false" })).status).toBe(503);
  for (const role of ["student", "company", undefined] as const) {
    identity = {
      issuer: env.CLERK_ISSUER,
      subject: "user_Test",
      ...(role ? { role } : {}),
      mfa: true,
    };
    expect((await send()).status).toBe(403);
  }
  identity = { issuer: env.CLERK_ISSUER, subject: "user_Test", role: "campus_admin" };
  expect((await send()).status).toBe(403);
  identity.mfa = true;
  expect((await send({ ...input, role: "campus_admin" })).status).toBe(422);
  expect((await send(input, { ...headers, "Idempotency-Key": "invalid" })).status).toBe(422);
  expect(
    (
      await app.request(
        `/campuses/${campus}/publications`,
        {
          method: "POST",
          headers: { ...headers, Origin: "https://other.example.org" },
          body: JSON.stringify(input),
        },
        env,
      )
    ).status,
  ).toBe(403);
  const listing = {
    kind: "listing",
    title: "Intern",
    companyId: key,
    description: "Tugas",
    requirements: "Syarat",
    city: "Jakarta",
    mode: "hybrid",
    sourceUrl: "https://example.org/jobs",
    closesAt: "2099-01-01T00:00:00Z",
    reason: "Disetujui",
  };
  expect((await send({ ...listing, sourceUrl: "https://user:pass@example.org/" })).status).toBe(
    422,
  );
  expect((await send({ ...listing, closesAt: "2000-01-01T00:00:00Z" })).status).toBe(422);
  expect(calls).toBe(0);
  const response = await send();
  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(calls).toBe(1);
});
