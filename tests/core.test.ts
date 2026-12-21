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
