import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const origin = "https://uji.magangkuy.xyz";
try {
  for (const width of [320, 1024]) {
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
  await p.waitForURL(`${origin}/masuk-clerk**`);
  await p.locator('input[name="identifier"]').waitFor();
  const google = p.getByRole("button", { name: /Google/i }).first();
  await expect(google).toBeVisible();
  if (process.env.PILOT_SCREENSHOTS === "1")
    await p.screenshot({ path: "docs/screens/pilot-login.png", fullPage: true });
  console.log("PASS Clerk rendering");
  await google.click();
  await p.waitForURL((u) => u.hostname === "accounts.google.com", { waitUntil: "commit" });
  expect(new URL(p.url()).pathname).not.toMatch(/error/i);
  console.log("PASS Google redirect");
} finally {
  await browser.close();
}
