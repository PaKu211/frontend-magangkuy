import { expect, test } from "@playwright/test";

test("catalogue, session bookmarks and health", async ({ page, request }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await request.get("/api/v1/health");
  expect(await res.json()).toEqual({ status: "ok" });
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("catalog.png"), fullPage: true });
  const input = page.getByRole("searchbox");
  await input.fill("BANDUNG");
  await expect(page.getByRole("article")).toHaveCount(1);
  const save = page.getByRole("button", { name: "Simpan Product Designer" });
  await save.press("Enter");
  await page.getByRole("button", { name: "Tersimpan (1)" }).click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await save.click();
  await expect(page.getByText("Belum ada lowongan tersimpan.")).toBeVisible();
  await page.getByText("Jelajahi lowongan").click();
  await input.fill("no-result");
  await page.getByText("Hapus pencarian").click();
  await expect(page.getByRole("article")).toHaveCount(3);
  expect(errors).toEqual([]);
});
