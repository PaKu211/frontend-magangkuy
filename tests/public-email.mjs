import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const origin = "http://localhost:8796";
const username = "test" + crypto.randomUUID().slice(0, 8),
  email = username + "@example.invalid",
  password = crypto.randomUUID(),
  replacement = crypto.randomUUID();
const a = await browser.newPage({ viewport: { width: 360, height: 800 } }),
  b = await browser.newPage();
const state = (p) =>
  p.evaluate(
    async () =>
      await (
        await fetch("/api/v1/account/state", { headers: { "X-Magangkuy-Action": "account" } })
      ).json(),
  );
const post = (p, route, body) =>
  p.evaluate(
    async ({ route, body }) =>
      (
        await fetch("/api/v1/account/" + route, {
          method: "POST",
          headers: { "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).status,
    { route, body },
  );
const inbox = async () => await (await a.request.get(origin + "/test-inbox?email=" + email)).json();
const visit = async (index) => {
  const text = (await inbox())[index];
  const link = new URL(text.split("\n").find((line) => line.startsWith("https://")));
  expect(link.origin).toBe("https://magangkuy.xyz");
  await b.goto("about:blank");
  await b.goto(origin + link.pathname + link.hash);
  await b.locator(".passwordForm").waitFor();
  expect(new URL(b.url()).hash).toBe("");
  return new URLSearchParams(link.hash.slice(1)).values().next().value;
};
const submit = (p) => p.locator(".passwordForm button[type=submit]").click();
try {
  for (const p of [a, b]) {
    p.setDefaultTimeout(12000);
    await p.route("**/api/v1/listings", (r) =>
      r.fulfill({ json: { items: [], persistent: true, nextCursor: null } }),
    );
    await p.goto(origin + "/jelajah");
  }
  await a.locator(".accountTrigger").click();
  await a.getByText("Belum punya akun? Daftar").click();
  for (const [name, value] of Object.entries({ username, email, password }))
    await a.locator('input[name="' + name + '"]').fill(value);
  await submit(a);
  await a.getByText("Kirim tautan").waitFor();
  const user = await state(a);
  expect(user.emailVerified).toBe(false);
  const alias = { id: user.id, action: "request", gmail: "synthetic@gmail.com" };
  expect(await post(a, "alias", alias)).toBe(403);
  expect(await post(b, "alias", alias)).toBe(401);
  expect(await post(a, "digest", { id: user.id })).toBe(403);
  expect(await post(b, "digest", { id: user.id })).toBe(401);
  const forgot = { action: "forgot", email };
  expect(await post(b, "email", forgot)).toBe(202);
  expect(await inbox()).toHaveLength(0);
  await submit(a);
  await a.locator("form [role=status]").waitFor();
  expect(await post(a, "email", { action: "request", id: user.id })).toBe(200);
  expect(await inbox()).toHaveLength(1);
  const verify = await visit(0);
  expect(await post(b, "email", { action: "reset", token: verify, password })).toBe(403);
  expect(await post(b, "email", { action: "verify", token: verify, password: replacement })).toBe(
    403,
  );
  await b.locator("[name=password]").fill(password);
  await submit(b);
  await b.locator("form [role=status]").waitFor();
  expect((await state(a)).emailVerified).toBe(true);
  expect(await post(b, "email", { action: "verify", token: verify, password })).toBe(403);
  await b.goto(origin + "/jelajah");
  await b.locator(".accountTrigger").click();
  await b.getByText("Lupa kata sandi?").click();
  await b.locator("[name=email]").fill(email);
  await submit(b);
  await b.locator("form [role=status]").waitFor();
  const reset = await visit(1);
  await b.locator("[name=password]").fill(replacement);
  await b.locator("[name=confirm]").fill(replacement);
  await submit(b);
  await b.locator("form [role=status]").waitFor();
  expect((await state(a)).id).toBeNull();
  expect(await post(b, "email", { action: "reset", token: reset, password })).toBe(403);
  expect(await post(b, "password", { action: "login", login: email, password })).toBe(403);
  expect(
    await post(b, "password", { action: "login", login: username, password: replacement }),
  ).toBe(200);
  expect((await state(b)).id).toBe(user.id);
  expect(await post(b, "digest", { id: user.id, email: "untrusted@example.invalid" })).toBe(200);
  expect((await inbox())[2]).toContain("Lowongan tersimpan: 0");
  expect(await post(b, "digest", { id: user.id })).toBe(429);
  expect(await post(b, "alias", { ...alias, gmail: "test@other.example" })).toBe(422);
  expect(await post(b, "alias", alias)).toBe(200);
  expect(await post(b, "alias", alias)).toBe(429);
  const letters = await (
    await b.request.get(origin + "/test-inbox?email=synthetic@gmail.com")
  ).json();
  const code = letters.at(-1).match(/[0-9]{8}/)[0];
  expect(
    await post(b, "alias", {
      id: user.id,
      action: "confirm",
      code: code === "00000000" ? "11111111" : "00000000",
    }),
  ).toBe(403);
  expect(await post(b, "alias", { id: user.id, action: "confirm", code })).toBe(200);
  expect(await post(b, "alias", { id: user.id, action: "confirm", code })).toBe(400);
  await b.setViewportSize({ width: 320, height: 900 });
  await b.goto(origin + "/jelajah");
  await b.locator(".accountTrigger").press("Enter");
  const panel = b.locator(".studentAlias");
  await panel.getByText(/Menunggu admin/).waitFor();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.ALIAS_SCREENSHOTS === "1")
    await panel.screenshot({ path: "docs/screens/alias-320.png", animations: "disabled" });
  console.log("PASS alias ownership, Gmail OTP, cooldown, replay");
  console.log("PASS signup, verification, recovery, replay rejection, session revocation");
} finally {
  for (const p of [a, b]) {
    const s = await state(p).catch(() => null);
    if (s?.username === username) await post(p, "delete", { id: s.id });
  }
  await browser.close();
}
