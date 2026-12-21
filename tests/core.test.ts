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
