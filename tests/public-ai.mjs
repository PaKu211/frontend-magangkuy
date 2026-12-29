// Run against the local public build only. All assistant requests are intercepted.
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [320, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(20000);
    let calls = 0;
    await page.route("**/api/v1/listings/*/*", (route) => {
      const req = route.request();
      expect(req.method()).toBe("POST");
      expect(req.postData()).toBeNull();
      expect(req.headers()["x-magangkuy-action"]).toBe("summary");
      calls++;
      if (calls === 1)
        return route.fulfill({ status: 429, json: { error: { code: "AI_DAILY_LIMIT" } } });
      return route.fulfill({ json: { summary: "Menganalisis data dengan SQL." } });
    });
    await page.goto("http://localhost:8790/jelajah");
    await page.locator('article a[href^="/lowongan/"]').first().press("Enter");
    const panel = page.getByRole("region", { name: "Asisten magang" });
    const button = (name) => panel.getByRole("button", { name, exact: true });
    await button("Ringkas lowongan").press("Enter");
    await expect(panel.getByRole("status")).toContainText("07.00 WIB");
    await expect(page.getByText("Pendaftaran eksternal", { exact: true })).toBeVisible();
    await button("Coba lagi").press("Enter");
    await expect(panel.getByText("Menganalisis data dengan SQL.")).toBeVisible();
    await button("Wawancara").press("Enter");
    await button("Ringkasan").press("Enter");
    await expect(panel.getByText("Menganalisis data dengan SQL.")).toBeVisible();
    expect(calls).toBe(2);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    console.log("PASS assistant", width);
    await page.close();
  }
} finally {
  await browser.close();
}
