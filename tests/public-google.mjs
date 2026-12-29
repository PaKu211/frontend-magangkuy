import assert from "node:assert/strict";

// Local Worker only. This test never follows the redirect or sends credentials to Google.
const origin = "http://localhost:8794";
let cookie = "";
const send = (body) =>
  fetch(`${origin}/api/v1/account/google`, {
    method: "POST",
    headers: {
      origin,
      "Content-Type": "application/json",
      "X-Magangkuy-Action": "account",
      cookie,
    },
    body: JSON.stringify(body),
  });
const response = await send({ action: "start" });
assert.equal(response.status, 200);
cookie = response.headers.get("set-cookie").split(";")[0];
const url = new URL((await response.json()).url);
assert.equal(url.origin, "https://accounts.google.com");
assert.equal(url.searchParams.get("redirect_uri"), `${origin}/jelajah`);
assert.equal(url.searchParams.get("client_id"), "fixture.apps.googleusercontent.com");
assert.ok(url.searchParams.get("nonce"));
const bad = { state: url.searchParams.get("state"), credential: "invalid" };
assert.equal((await send(bad)).status, 403);
assert.equal((await send(bad)).status, 403);
console.log("PASS Google redirect, invalid token and replay");
