import assert from "node:assert/strict";
import test from "node:test";
import { inspect } from "../tools/check-clerk.mjs";

const live = `pk_live_${btoa("clerk.magangkuy.xyz$")}`;
async function run(key = live, enabled = true, redirect = false) {
  return inspect(
    async (url, options) => {
      assert.equal(options.redirect, "manual");
      const path = new URL(url).pathname;
      if (path === "/v1/environment")
        return Response.json({
          user_settings: {
            social: { oauth_google: { enabled, authenticatable: true } },
            attributes: {
              email_address: { enabled: true, verify_at_sign_up: true },
              password: { enabled: true },
            },
          },
        });
      if (path.endsWith("jwks.json"))
        return Response.json({ keys: [{ kty: "RSA", kid: "test", n: "test", e: "AQAB" }] });
      if (path.endsWith("options")) return Response.json({ clerk: key });
      if (path === "/masuk-clerk")
        return new Response("page", {
          status: redirect ? 302 : 200,
          headers: { "content-type": "text/html" },
        });
      throw Error("unexpected route");
    },
    async () => ["frontend.example"],
  );
}
test("checks live instance and Google without authenticating", async () => {
  assert.ok((await run()).every((r) => r.ok));
  for (const key of [null, live.replace("live", "test"), `pk_live_${btoa("other.example$")}`]) {
    assert.ok((await run(key)).some((r) => !r.ok));
  }
  assert.ok((await run(live, false)).some((r) => !r.ok));
  assert.ok((await run(live, true, true)).some((r) => !r.ok));
});
test("an unavailable endpoint blocks activation", async () => {
  const fail = async () => {
    throw Error("offline");
  };
  const results = await inspect(fail, fail);
  assert.equal(results.length, 5);
  assert.ok(results.every((r) => !r.ok));
});
