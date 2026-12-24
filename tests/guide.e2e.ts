import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test("panduan mahasiswa dapat dibaca dengan keyboard dan layar sempit", async ({
  page,
}, testInfo) => {
  await page.goto("/panduan");
  await expect(page.getByRole("heading", { name: /Langkah kecil hari ini/ })).toBeVisible();
  const question = page.getByText("Apakah menekan Simpan berarti sudah melamar?", { exact: true });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Belum. Simpan hanya menambahkan/)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Belum. Simpan hanya menambahkan/)).not.toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole("link", { name: /Kunjungi MagangHub/ })).toHaveAttribute(
    "href",
    "https://maganghub.kemnaker.go.id/",
  );
  if (["390", "1440"].includes(testInfo.project.name)) {
    await mkdir(resolve("docs/screens"), { recursive: true });
    await page.screenshot({
      path: `docs/screens/guide-${testInfo.project.name}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("link", { name: "Temukan tempat magang" }).click();
  await expect(page).toHaveURL(/\/jelajah$/);
});
