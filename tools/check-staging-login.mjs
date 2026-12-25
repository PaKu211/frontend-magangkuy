import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "https://magangkuy-staging.mlar.workers.dev";
const send = process.argv.includes("--send-event");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const endpoint = `${origin}/api/v1/events/ui_exception`;
  let armed = false;
  await page.route(`${origin}/api/v1/events/*`, (route) => {
    if (armed && route.request().url() === endpoint) {
      armed = false;
      return route.continue();
    }
    return route.fulfill({ status: 204 });
  });
  await page.goto(`${origin}/masuk`, { waitUntil: "domcontentloaded" });
  await page.locator('input[name="identifier"]').waitFor({ state: "visible" });
  assert.ok(await page.evaluate(() => window.Clerk?.loaded && !window.Clerk.session));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 870 });
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => document.activeElement !== document.body));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  for (const [path, status] of [
    ["session", 401],
    ["me", 404],
    ["partner/drafts", 404],
  ]) {
    const response = await page.request.get(`${origin}/api/v1/${path}`, { maxRedirects: 0 });
    assert.equal(response.status(), status);
  }
  armed = send;
  const pending = page.waitForResponse(endpoint, { timeout: 8000 });
  await page.evaluate(() =>
    window.dispatchEvent(new ErrorEvent("error", { message: "synthetic" })),
  );
  const response = await pending;
  const request = response.request();
  assert.equal(request.method(), "POST");
  assert.ok(!request.postData());
  const headers = await request.allHeaders();
  assert.ok(!headers.cookie && !headers.authorization && !headers.referer);
  assert.equal(response.status(), 204);
  console.log(
    "OK: Clerk anonymous, private routes closed, telemetry",
    send ? "HTTP 204 (check Sentry separately)" : "intercepted",
  );
  const accounts = "https://magangkuy-accounts.mlar.workers.dev";
  for (const path of ["me", "me/dashboard", "me/bookmarks", "applications"]) {
    const denied = await page.request.get(`${accounts}/api/v1/${path}`, { maxRedirects: 0 });
    assert.equal(denied.status(), 401);
    assert.match(denied.headers()["cache-control"] ?? "", /no-store/);
  }
  const catalog = await page.request.get(`${accounts}/api/v1/listings?limit=1`);
  assert.equal(catalog.status(), 200);
  assert.equal((await catalog.json()).persistent, true);
  await page.goto(`${accounts}/masuk`);
  await page.locator('input[name="identifier"]').waitFor({ state: "visible" });
  await page.getByRole("link", { name: "Belum punya akun? Daftar" }).focus();
  await page.keyboard.press("Enter");
  await page.locator(".cl-signUp-root input").first().waitFor({ state: "visible" });
  assert.equal(new URL(page.url()).pathname, "/daftar");
  console.log("OK: account registration, persistent catalog, anonymous requests denied");
} finally {
  await browser.close();
}
