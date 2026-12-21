import { expect, test } from "@playwright/test";

test("catalogue, session bookmarks and health", async ({ page, request }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await request.get("/api/v1/health");
  expect(await res.json()).toEqual({ status: "ok" });
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("catalog.png"), fullPage: false });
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
  await expect(page.getByRole("article")).toHaveCount(12);
  expect(errors).toEqual([]);
});

test("combine filters, sort, return to exact results and undo removal", async ({ page }) => {
  await page.goto("/jelajah");
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Remote", { exact: true }).check();
  await dialog.getByLabel("Hybrid", { exact: true }).check();
  await dialog.getByLabel("Teknologi", { exact: true }).check();
  await dialog.getByRole("button", { name: /Tampilkan/ }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
  await page.getByLabel("Urutkan").selectOption("pay");
  await expect(page.getByRole("article").first()).toContainText("Mobile Developer");
  const url = page.url();
  await page.getByRole("link", { name: "Frontend Developer" }).click();
  await expect(dialog).toContainText("Persyaratan");
  await dialog.getByRole("button", { name: "Simpan Frontend Developer" }).click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(url);
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(4);
  await page.getByRole("button", { name: "Tersimpan (1)" }).click();
  await page.getByRole("button", { name: "Simpan Frontend Developer" }).click();
  await page.getByText("Urungkan").click();
  await expect(page.getByRole("article")).toHaveCount(1);
});
test("comparison limit and narrow viewport", async ({ page }, info) => {
  await page.goto("/");
  for (const name of ["Frontend Developer", "Product Designer", "Data Analyst"]) {
    await page.getByRole("button", { name: `Bandingkan ${name}` }).click();
  }
  await expect(page.getByRole("button", { name: "Bandingkan Backend Developer" })).toBeDisabled();
  await page.getByRole("button", { name: "Bandingkan (3/3)" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await expect(page.getByRole("table")).toContainText("Rp3.500.000");
  expect(await page.locator(".panelbody").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
    true,
  );
  await page.screenshot({ path: info.outputPath("compare.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("retry unavailable catalog and open expired deep link", async ({ page }, info) => {
  await page.route("**/api/v1/listings?*", (route) => route.abort(), { times: 1 });
  await page.goto("/lowongan/a0000000-0000-4000-8000-000000000012");
  await page.getByText("Coba lagi").click();
  await expect(page.getByRole("dialog")).toContainText("Pendaftaran sudah ditutup");
  await page.screenshot({ path: info.outputPath("detail.png") });
  await page.getByRole("button", { name: "Kembali" }).click();
  await expect(page).toHaveURL(/jelajah$/);
});

test("filter preview is reversible and missing detail recovers", async ({ page }, info) => {
  await page.goto("/jelajah?mode=Remote");
  const before = page.url();
  await page.getByRole("button", { name: "Filter (1)" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Data", { exact: true }).check();
  await page.screenshot({ path: info.outputPath("filters.png") });
  await page.keyboard.press("Escape");
  expect(page.url()).toBe(before);
  await expect(page.getByRole("article")).toHaveCount(4);
  await page.goto("/lowongan/unknown");
  await expect(dialog).toContainText("Lowongan tidak ditemukan");
  await dialog.getByRole("button", { name: "Tutup" }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
});
