import { expect, test } from "@playwright/test";
import axe from "axe-core";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

const routes = [
  "/jelajah",
  "/ruang-kerja",
  "/beranda",
  "/lamaran",
  "/lamaran/baru",
  "/notifikasi",
  "/dokumen",
  "/mitra",
  "/simulasi-internal",
  "/kampus",
  "/akun/mahasiswa",
];
test("N03 accessible names, semantics, contrast and reflow", async ({ page }) => {
  test.setTimeout(90000);
  for (const route of routes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (route === "/jelajah") await expect(page.getByRole("article")).toHaveCount(12);
    await page.addScriptTag({ content: axe.source });
    const issues = await page.evaluate(async () => {
      const result = await window.axe.run({
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });
      return result.violations.map((v) => ({
        rule: v.id,
        selector: v.nodes[0]?.target,
        reason: v.nodes[0]?.failureSummary,
      }));
    });
    expect.soft(issues, route).toEqual([]);
    expect
      .soft(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        route,
      )
      .toBe(true);
  }
});
