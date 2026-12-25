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
} finally {
  await browser.close();
}
