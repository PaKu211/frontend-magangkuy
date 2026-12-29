import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const production = process.argv.includes("--production");
const origin = production ? "https://magangkuy.xyz" : "https://uji.magangkuy.xyz";
try {
  for (const width of production ? [] : [320, 1024]) {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    await page.goto(`${origin}/surat`);
    await page.getByRole("heading", { name: "Email lamaran" }).waitFor();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Terima contoh undangan" }).press("Enter");
    await page.getByText("Simulasi salinan juga masuk ke Gmail.").waitFor();
    await page.getByRole("button", { name: "Webmail contoh" }).click();
    await page.locator("select").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Simulasikan balasan" }).click();
    await page.getByRole("button", { name: "Di aplikasi" }).click();
    await page.getByText("Balasan contoh dari", { exact: false }).waitFor();
    if (process.env.PILOT_SCREENSHOTS === "1")
      await page.screenshot({ path: `docs/screens/pilot-mail-${width}.png`, fullPage: true });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    console.log("PASS email", width);
    await page.close();
  }
  const p = await browser.newPage({ viewport: { width: 390, height: 860 } });
  p.on("pageerror", (err) => console.log("Page error", err.name));
  p.on("console", (msg) => {
    if (msg.text().includes("Content Security Policy"))
      console.log("CSP", msg.text().match(/https:\/\/[a-z0-9.-]+/i)?.[0]);
  });
  await p.goto(`${origin}/jelajah`);
  await p.locator(".accountTrigger").click();
  if (production) {
    const link = p.getByRole("link", { name: "Masuk atau daftar dengan Clerk" });
    await expect(link).toHaveAttribute("href", "/masuk-clerk");
    await link.press("Enter");
  }
  await p.waitForURL((url) => url.origin === origin && url.pathname === "/masuk-clerk");
  await p.locator('input[name="identifier"]').waitFor();
  const google = p.getByRole("button", { name: /Google/i }).first();
  await expect(google).toBeVisible();
  if (!production && process.env.PILOT_SCREENSHOTS === "1")
    await p.screenshot({ path: "docs/screens/pilot-login.png", fullPage: true });
  console.log("PASS Clerk rendering");
  let missingGoogleClient = false;
  p.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== "https://accounts.google.com") return;
    const callback = url.searchParams.get("redirect_uri");
    if (callback === "https://clerk.magangkuy.xyz/v1/oauth_callback") {
      missingGoogleClient = !url.searchParams.get("client_id")?.trim();
      console.log("Callback Clerk Production", callback);
    }
  });
  await google.click();
  await p.waitForURL((u) => u.origin === "https://accounts.google.com", { waitUntil: "commit" });
  const destination = new URL(p.url());
  if (/error/i.test(destination.pathname) || destination.searchParams.has("error")) {
    const body = await p
      .locator("body")
      .innerText({ timeout: 10000 })
      .catch(() => "");
    if (missingGoogleClient || /missing required parameter:\s*client_id/i.test(body))
      throw Error(
        "Google OAuth: client_id kosong. Lengkapi kredensial Google di Clerk Production → SSO connections.",
      );
    const reason = body.match(
      /redirect_uri_mismatch|invalid_client|deleted_client|access_denied|invalid_request|disallowed_useragent|org_internal|unauthorized_client|app_not_configured_for_user/i,
    );
    throw Error(`Google OAuth: ${reason?.[0] ?? "periksa konfigurasi di Google Auth Platform"}`);
  }
  console.log("PASS Google redirect");
} finally {
  await browser.close();
}
