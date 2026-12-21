import { expect, it } from "vitest";
import api from "../apps/api/src/index";
import { requestLimit, responseBytes } from "../apps/web/api-bridge";
import { limit } from "../packages/contracts/documents";

it("preserves binary PDF payloads and JSON in the local API bridge", async () => {
  const bytes = Uint8Array.from([37, 80, 68, 70, 45, 0, 128, 255, 13, 10]);
  expect(await responseBytes(new Response(bytes))).toEqual(Buffer.from(bytes));
  expect((await responseBytes(Response.json({ name: "Halo 🌏" }))).toString()).toBe(
    '{"name":"Halo 🌏"}',
  );
});
it("uses the shared PDF limit only for upload PUTs", () => {
  const path = "/api/v1/document-uploads/demo";
  expect(requestLimit(`${path}?a=b`, "PUT")).toBe(limit);
  expect(requestLimit(path, "POST")).toBe(4096);
  expect(requestLimit(`${path}/extra`, "PUT")).toBe(4096);
  expect(requestLimit("/api/v1/documents/uploads", "POST")).toBe(4096);
  expect(requestLimit("/api/v1/applications/external", "POST")).toBe(32000);
});
it("keeps private routes unavailable without service bindings", async () => {
  for (const path of [
    "documents",
    "applications",
    "me/bookmarks",
    "partner/listings/example/candidates",
  ]) {
    const response = await api.request(
      `/api/v1/${path}`,
      { headers: { Authorization: "Bearer test" } },
      {},
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
});
