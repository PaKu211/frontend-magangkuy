import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const pages = [];
const origin = "http://localhost:8790";
const username = "mk" + crypto.randomUUID().slice(0, 9);
const email = username + "@example.invalid";
const password = crypto.randomUUID();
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
async function page(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  pages.push(p);
  await p.route("**/api/v1/listings", (r) =>
    r.fulfill({ json: { persistent: true, items: [], nextCursor: null } }),
  );
  await p.goto(origin + "/jelajah");
  await p.locator(".accountTrigger").click();
  return p;
}
async function submit(p, fields) {
  for (const [name, value] of Object.entries(fields))
    await p.locator('input[name="' + name + '"]').fill(value);
  await p.locator("form.passwordForm [type=submit]").click();
  await p.getByRole("button", { name: "Akun", exact: true }).waitFor();
}
try {
  const a = await page(320);
  await a.getByRole("button", { name: "Belum punya akun? Daftar" }).click();
  await submit(a, { username, email, password });
  const owner = await state(a);
  expect(owner.username).toBe(username);
  expect(owner.id).toBeTruthy();
  const b = await page(1440);
  expect(
    await post(b, "password", { action: "attach", username, email, password, id: owner.id }),
  ).toBe(403);
  expect(await post(b, "password", { action: "signup", username, email, password })).toBe(409);
  expect(
    await post(b, "password", { action: "login", login: email, password: crypto.randomUUID() }),
  ).toBe(403);
  expect(await post(b, "password", { action: "signup", username, email, password: "short" })).toBe(
    422,
  );
  expect((await state(b)).id).toBeNull();
  await submit(b, { login: email.toUpperCase(), password });
  expect((await state(b)).id).toBe(owner.id);
  const saved = [crypto.randomUUID()];
  expect(
    await post(b, "save", { id: owner.id, revision: owner.revision, ...owner.data, saved }),
  ).toBe(200);
  expect((await state(a)).data.saved).toEqual(saved);
  const c = await page(768);
  await submit(c, { login: username, password });
  expect((await state(c)).id).toBe(owner.id);
  expect((await state(c)).data.saved).toEqual(saved);
  expect(await post(a, "delete", { id: owner.id })).toBe(200);
  expect((await state(b)).id).toBeNull();
  console.log("PASS");
} finally {
  try {
    for (const p of pages) {
      const s = await state(p);
      if (s.username === username) await post(p, "delete", { id: s.id });
    }
  } finally {
    await browser.close();
  }
}
