import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

type Metrics = { LCP: number; CLS: number; INP: number };
declare global {
  interface Window {
    lab: Partial<Metrics>;
  }
}
test("N01 public JavaScript and five fresh visits", async ({ browser, baseURL }, info) => {
  test.setTimeout(60000);
  const runs: Metrics[] = [];
  const library = readFileSync("node_modules/web-vitals/dist/web-vitals.iife.js", "utf8");
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    try {
      await page.addInitScript({
        content: `${library}
 window.lab={};
 for (const key of ["LCP","CLS","INP"]) webVitals["on"+key](metric=>window.lab[key]=metric.value,{reportAllChanges:true});
 `,
      });
      const scripts: Promise<number>[] = [];
      page.on("response", (res) => {
        if (res.request().resourceType() === "script")
          scripts.push(res.body().then((body) => gzipSync(body).length));
      });
      await page.goto(new URL("/jelajah", baseURL).href);
      await expect(page.getByRole("article")).toHaveCount(12);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => window.lab.LCP !== undefined);
      const bytes = (await Promise.all(scripts)).reduce((s, b) => s + b, 0);
      expect(bytes).toBeGreaterThan(0);
      expect(bytes).toBeLessThanOrEqual(150 * 1024);
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.waitForFunction(
        () => Object.values(window.lab).filter(Number.isFinite).length === 3,
      );
      const metrics = await page.evaluate(() => window.lab as Metrics);
      runs.push(metrics);
      console.log("N01", i + 1, bytes, metrics);
    } finally {
      await page.close();
    }
  }
  const p75 = (key: keyof Metrics) => runs.map((row) => row[key]).sort((a, b) => a - b)[3];
  const result = {
    browser: browser.version(),
    runs,
    p75: { LCP: p75("LCP"), INP: p75("INP"), CLS: p75("CLS") },
  };
  console.log("N01 lab", result.p75);
  expect(result.p75.CLS).toBeLessThanOrEqual(0.1);
  await info.attach("vitals.json", {
    body: JSON.stringify(result),
    contentType: "application/json",
  });
});
