import { expect, it } from "vitest";
import demo from "../apps/api/src/staging";

const env = { DEMO_SOURCE: "supabase_https", CATALOG_ENABLED: "true" };
it("keeps the Relay snapshot independent of the partner catalog", async () => {
  const path = "/api/v1/relay/listings";
  const r = await demo.request(path + "?payType=paid&limit=50", {}, env);
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(await r.json()).toMatchObject({
    persistent: false,
    asOf: "2026-12-21",
    items: expect.arrayContaining([
      expect.objectContaining({ title: "Product Designer", durationWeeks: 12 }),
    ]),
  });
  expect((await demo.request(path + "?limit=51", {}, env)).status).toBe(422);
  expect((await demo.request(path, { method: "POST" }, env)).status).toBe(405);
  expect((await demo.request("/api/v1/listings", {}, env)).status).toBe(503);
});
