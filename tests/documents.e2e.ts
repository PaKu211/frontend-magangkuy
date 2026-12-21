import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

const btn = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const fits = async (p: Page) =>
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
async function sample(p: Page) {
  await btn(p, "Gunakan PDF contoh").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
}
test("synthetic file picker, validation, download and deletion", async ({ page }, info) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/jelajah");
  await btn(page, "Dokumen").press("Enter");
  await btn(page, "Tambah CV").click();
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles({
    name: "private.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 private %%EOF"),
  });
  await expect(page.getByRole("alert")).toContainText("diblokir");
  await picker.setInputFiles({
    name: "large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(5242881),
  });
  await expect(page.getByRole("alert")).toContainText("5 MiB");
  const pending = page.waitForEvent("download");
  await btn(page, "Unduh contoh").click();
  const file = await pending;
  const buffer = await readFile(await file.path());
  expect(buffer.toString()).toContain("DOKUMEN CONTOH");
  await picker.setInputFiles({
    name: file.suggestedFilename(),
    mimeType: "application/pdf",
    buffer,
  });
  await expect(page.locator(".docReady")).toHaveText("Siap");
  await page.reload();
  const storage = await page.evaluate(() => JSON.stringify(sessionStorage));
  expect(storage).not.toContain("private.pdf");
  expect(storage).not.toContain("%PDF");
  await btn(page, "Hapus versi 1").click();
  await btn(page, "Hapus versi").click();
  await expect(page.locator(".docVersion")).toHaveCount(0);
  await btn(page, "Tambah CV").click();
  await fits(page);
  await page.screenshot({ path: info.outputPath("picker.png") });
  await page.keyboard.press("Escape");
  await btn(page, "Tambah CV").click();
  await sample(page);
  await expect(page.locator(".docVersion")).toContainText("Versi 2");
  expect(writes).toEqual([]);
});
test("pin a ready version and retain it after a revision", async ({ page }, info) => {
  await page.goto("/dokumen");
  await btn(page, "Tambah CV").click();
  await sample(page);
  await btn(page, "Jelajah").click();
  await page.getByRole("link", { name: "Frontend Developer" }).click();
  await btn(page, "Catat lamaran").click();
  await btn(page, "Pilih lampiran").click();
  await page.getByRole("dialog").getByRole("combobox").selectOption({ label: "Versi 1" });
  await btn(page, "Simpan lampiran").click();
  await expect(btn(page, "CV · v1")).toBeVisible();
  await btn(page, "Dokumen").click();
  for (const kind of ["Portofolio", "Transkrip", "Surat lamaran"]) {
    await page.locator(".docChoices button").filter({ hasText: kind }).click();
    await btn(page, `Tambah ${kind}`).click();
    await sample(page);
  }
  await page.locator(".docChoices button").first().click();
  await btn(page, "Versi baru").click();
  await sample(page);
  await expect(page.locator(".docVersion")).toHaveCount(2);
  await expect(btn(page, "Hapus versi 1")).toHaveCount(0);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  await page.screenshot({ path: info.outputPath("documents.png"), fullPage: true });
  await page.locator(".docRef").click();
  await expect(btn(page, "CV · v1")).toBeVisible();
  await btn(page, "Ubah tahap").click();
  await page.getByLabel("Tahap berikutnya").selectOption("submitted");
  await btn(page, "Saya sudah melamar").click();
  await expect(btn(page, "Pilih lampiran")).toHaveCount(0);
  await expect(btn(page, "CV · v1")).toBeVisible();
  await fits(page);
});

test("prepare a sample CV from the listing, resume the same record after reload", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/jelajah");
  await page.getByRole("link", { name: "Frontend Developer" }).press("Enter");
  await btn(page, "Catat lamaran").press("Enter");
  await btn(page, "Buat dan lampirkan CV contoh").press("Enter");
  await expect(page.locator(".docPins")).toContainText("CV · v1");
  await fits(page);
  await btn(page, "Jelajah").click();
  await page.reload();
  await btn(page, "Persiapan · Lihat lamaran").press("Enter");
  await expect(page.locator(".docPins")).toContainText("CV · v1");
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
  expect(writes).toEqual([]);
});
