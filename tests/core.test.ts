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

it("paginates public positions without duplicates and supports deep links", async () => {
  const url = "/api/v1/listings";
  const get = async (query: string) =>
    (await (await api.request(url + query)).json()) as {
      items: { id: string; title: string }[];
      nextCursor: string;
      total: number;
    };
  const first = await get("?limit=6");
  const second = await get(`?limit=6&cursor=${first.nextCursor}`);
  expect(new Set([...first.items, ...second.items].map((j) => j.id)).size).toBe(first.total);
  expect(second.nextCursor).toBeNull();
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
