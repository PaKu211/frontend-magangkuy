import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const confirm = (page: Page, name: string) =>
  page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
test("Detail distinguishes tab bookmarks from preparation before acting", async ({ page }) => {
  await page.goto("/jelajah");
  await page.getByRole("link", { name: "Frontend Developer" }).press("Enter");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Simpan Frontend Developer" });
  const track = dialog.getByRole("button", { name: "Catat lamaran" });
  await expect(track).toHaveAccessibleDescription(/tab ini.*tidak dikirim ke perusahaan/i, {
    timeout: 2000,
  });
  await expect(save).toHaveAccessibleDescription(/tidak masuk ke akun/i);
  await save.press("Space");
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(track).toBeVisible();
  await noOverflow(page);
  await track.press("Enter");
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
  await page.reload();
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
});
test("track a position without submitting, change stage and keep notes", async ({ page }, info) => {
  await page.goto("/jelajah");
  await page.getByRole("link", { name: "Frontend Developer" }).click();
  await confirm(page, "Catat lamaran");
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
  await button(page, "Ubah tahap").click();
  await page.getByLabel("Tahap berikutnya").selectOption("submitted");
  await confirm(page, "Saya sudah melamar");
  await expect(page.locator(".history li")).toHaveCount(2);
  await button(page, "Tambah catatan").click();
  await page.getByLabel("Isi catatan").fill("Diskusikan aksesibilitas situs");
  await confirm(page, "Simpan catatan");
  await page.reload();
  await expect(page.locator(".note p")).toHaveText("Diskusikan aksesibilitas situs");
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("notes.png") });
  await button(page, "Edit catatan").click();
  await page.getByLabel("Isi catatan").fill("Revisi");
  await confirm(page, "Simpan catatan");
  await expect(page.locator(".note p")).toHaveText("Revisi");
  await button(page, "Hapus catatan").click();
  await confirm(page, "Hapus");
  await expect(page.locator(".note")).toHaveCount(0);
  await button(page, "Arsipkan").click();
  await confirm(page, "Arsipkan");
  await page.locator(".item").first().click();
  await expect(page.locator(".history li")).toHaveCount(2);
  await button(page, "Pulihkan").click();
  await confirm(page, "Pulihkan");
  await expect(button(page, "Aktif (1)")).toBeVisible();
});
test("browse, filter, compare exported data and clear local samples", async ({ page }, info) => {
  await page.goto("/lamaran");
  await button(page, "Coba 5 contoh lamaran").click();
  await expect(page.locator(".item")).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("tracker.png"), fullPage: true });
  await page.getByLabel("Filter tahap").selectOption("interview");
  await expect(page.locator(".item")).toHaveCount(1);
  await page.getByLabel("Cari lamaran").fill("tidak ada");
  await button(page, "Hapus filter").click();
  await button(page, "Cadangan").click();
  for (const kind of ["CSV", "JSON"]) {
    const waiting = page.waitForEvent("download");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(`^${kind} ·`) })
      .click();
    const file = await waiting;
    const data = await readFile(await file.path(), "utf8");
    if (kind === "CSV") {
      expect(data.split("\r\n")).toHaveLength(6);
      expect(data).not.toContain("Siapkan demo");
    } else {
      expect(JSON.parse(data).applications).toHaveLength(5);
      expect(data).toContain("Siapkan demo");
    }
  }
  await page.keyboard.press("Escape");
  await page.locator(".item").first().click();
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("timeline.png"), fullPage: true });
  await button(page, "Ubah tahap").click();
  await page.getByLabel("Tahap berikutnya").selectOption("withdrawn");
  await confirm(page, "Simpan tahap");
  await expect(page.locator(".record .stage")).toHaveText("Ditarik");
  await expect(button(page, "Ubah tahap")).toHaveCount(0);
  if (await button(page, "Semua lamaran").isVisible()) await button(page, "Semua lamaran").click();
  await button(page, "Hapus semua data lamaran di tab ini").click();
  await confirm(page, "Hapus semua");
  await expect(page.getByText("Mulai lacak lamaranmu")).toBeVisible();
});
