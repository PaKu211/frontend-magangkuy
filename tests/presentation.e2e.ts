import { expect, test } from "@playwright/test";

test("T03–T10 panduan presentasi, contoh lamaran dan navigasi satu tab", async ({ page }) => {
  await page.goto("/presentasi.html");
  await expect(page.locator("main section")).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Buka aplikasi" }).first()).toBeFocused();
  await page.getByRole("link", { name: "Lamaran", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Coba 5 contoh lamaran" }).press("Enter");
  await expect(page.locator(".item")).toHaveCount(5);
  await page.goto("/presentasi.html#demo");
  await page.getByRole("link", { name: "Lamaran", exact: true }).press("Enter");
  await expect(page.locator(".item")).toHaveCount(5);
});
