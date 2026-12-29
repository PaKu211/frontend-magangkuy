import assert from "node:assert/strict";
import test from "node:test";
import { checkRouting } from "../tools/check-routing.mjs";

test("routing reports account denial separately and omits sensitive data", async () => {
  const checks = await checkRouting("Bearer synthetic", async (url, options) => {
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, "Bearer synthetic");
    assert.equal(options.method ?? "GET", "GET");
    assert.equal(new URL(url).origin, "https://api.cloudflare.com");
    return url.includes("/accounts/")
      ? Response.json({ errors: [{ code: 10000, message: "synthetic" }] }, { status: 403 })
      : Response.json({ success: true, result: [{ email: "private@example.invalid" }] });
  });
  assert.deepEqual(checks, [
    { label: "Tujuan akun", ok: false, status: 403, code: 10000 },
    { label: "Aturan zona", ok: true, status: 200, code: null },
  ]);
});
test("routing fails closed for missing key, network failure and malformed response", async () => {
  await assert.rejects(checkRouting(" "), /ROUTING_API_TOKEN/);
  const results = await checkRouting("synthetic", async (url) => {
    if (url.includes("/accounts/")) throw Error("synthetic");
    return new Response("synthetic");
  });
  assert.equal(
    results.every((row) => !row.ok),
    true,
  );
  assert.doesNotMatch(JSON.stringify(results), /synthetic/);
});
