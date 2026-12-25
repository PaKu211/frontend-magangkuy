import { expect, type Page, test } from "@playwright/test";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const checkWidth = async (p: Page) =>
  expect(
    await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll("dialog,.panelbody")].every(
        (x) => x.scrollWidth <= x.clientWidth + 1,
      ),
    ),
  ).toBe(true);
test("partner creates, revises and submits a private draft with keyboard", async ({
  page,
}, info) => {
  await page.goto("/beranda");
  await page.getByRole("link", { name: "Portal mitra" }).press("Enter");
  await expect(page.getByText("Data Analyst Intern")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await checkWidth(page);
  await page.screenshot({ path: info.outputPath("partner.png"), fullPage: true });
  await button(page, "Buat lowongan").press("Enter");
  await checkWidth(page);
  for (const [key, val] of Object.entries({
    title: "Desain Grafis",
    city: "Serang",
    pay: "Tanpa uang saku",
    description: "Membuat poster",
    requirements: "Tipografi",
  }))
    await page.locator(`form [name=${key}]`).fill(val);
  await button(page, "Simpan draf").click();
  await expect(page.getByRole("status")).toContainText("Draf tersimpan");
  await page.getByLabel("Cari lowongan").fill("Grafis");
  await button(page, "Edit").click();
  await page.locator("[name=city]").fill("Cilegon");
  await button(page, "Simpan draf").click();
  const row = page.locator("article").filter({ hasText: "Desain Grafis" });
  await expect(row).toContainText("Cilegon");
  await row.getByText("Ajukan").click();
  await button(page, "Ajukan ke kampus").click();
  await expect(row).toContainText("Dalam tinjauan");
  await page.reload();
  await expect(row).toContainText("Dalam tinjauan");
  await page.getByLabel("Organisasi aktif").selectOption("ruang");
  await expect(button(page, "Buat lowongan")).toHaveCount(0);
  await expect(row).toHaveCount(0);
  await button(page, "Profil organisasi").click();
  await expect(page.getByText("Industri kreatif · Bandung")).toBeVisible();
  await page.goto("/simulasi-internal");
  await expect(page.getByText("Desain Grafis")).toHaveCount(0);
});
test("consent, pinned sample, candidate stage, student history and withdrawal", async ({
  page,
}, info) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/dokumen");
  await button(page, "Tambah CV").click();
  await button(page, "Gunakan PDF contoh").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/simulasi-internal");
  await button(page, "Lihat & lamar").first().click();
  await page.getByLabel("Versi CV").selectOption("sample");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Versi CV").selectOption({ index: 1 });
  await expect(button(page, "Kirim simulasi")).toBeDisabled();
  await page.getByRole("checkbox").check();
  await checkWidth(page);
  await page.screenshot({ path: info.outputPath("consent.png") });
  await button(page, "Kirim simulasi").click();
  await expect(button(page, "Riwayat")).toBeVisible();
  await page.goto("/mitra");
  await button(page, "Kandidat").click();
  await expect(page.getByText("Alya Contoh")).toBeVisible();
  await checkWidth(page);
  await page.screenshot({ path: info.outputPath("candidates.png"), fullPage: true });
  await page.getByLabel("Cari kandidat").fill("alya");
  await button(page, "Detail").click();
  await page.getByLabel("Tahap berikutnya").selectOption("screening");
  await expect(button(page, "Konfirmasi tahap")).toBeDisabled();
  await page.getByRole("checkbox").check();
  await button(page, "Konfirmasi tahap").click();
  await expect(page.locator("article")).toContainText("Seleksi");
  await page.goto("/simulasi-internal");
  await button(page, "Riwayat").click();
  await expect(page.getByText(/Diperbarui mitra/)).toBeVisible();
  await page.getByLabel("Tahap berikutnya").selectOption("withdrawn");
  await page.getByRole("checkbox").check();
  await button(page, "Konfirmasi tahap").click();
  await expect(page.getByText(/3 pemberitahuan · Ditarik/)).toBeVisible();
  await page.goto("/mitra");
  await button(page, "Kandidat").click();
  await expect(page.getByText("Dara Contoh")).toBeVisible();
  await expect(page.getByText("Alya Contoh")).toHaveCount(0);
  expect(writes).toEqual([]);
});
