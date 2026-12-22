import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("T19 daftar perangkat lintas tab, konflik, ekspor dan hapus tanpa API privat", async ({
  page,
  context,
}, info) => {
  const requests: string[] = [];
  context.on("request", (r) => {
    if (r.url().includes("/api/")) requests.push(r.url());
  });
  await page.goto("/");
  await expect(page.getByText(/Akun mahasiswa belum dibuka/)).toBeVisible();
  await expect(page.getByText("Belum ada lowongan")).toBeVisible();
  await expect(page.getByRole("link", { name: "Buka MagangHub" })).toHaveAttribute(
    "href",
    "https://maganghub.kemnaker.go.id/",
  );
  const add = page.getByRole("button", { name: "Tambah lowongan" });
  await add.press("Enter");
  await page.locator("#title").fill("Frontend Intern");
  await page.locator("#company").fill("Studio Uji");
  await page.locator("#source").fill("javascript:alert(1)");
  await page.getByText("Simpan di perangkat", { exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.locator("#source").fill("https://example.org/frontend");
  await page.locator("#deadline").fill("2030-05-03");
  await page.getByText("Simpan di perangkat", { exact: true }).click();
  await expect(page.getByText("Catatan tersimpan di perangkat ini.")).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh tenggat (.ics)" }).click();
  expect(await readFile(await (await file).path(), "utf8")).toContain(
    "DTSTART;VALUE=DATE:20300503",
  );
  const second = await context.newPage();
  await second.goto("/ruang-kerja");
  await second.getByRole("button", { name: "Edit lowongan" }).click();
  await second.locator("#title").fill("Versi usang");
  await page.getByLabel("Catat tahap Frontend Intern").selectOption("submitted");
  await page.getByRole("button", { name: "Simpan tahap" }).click();
  await expect(page.getByText("Dilamar", { exact: true })).toBeVisible();
  await second.getByText("Simpan perubahan", { exact: true }).click();
  await expect(second.getByRole("alert")).toContainText("berubah di tab lain");
  await second.close();
  await page.reload();
  await expect(page.getByText("Dilamar", { exact: true })).toBeVisible();
  await page.getByText("Riwayat dan catatan").click();
  await expect(page.getByText(/Persiapan ·/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("planner.png"), fullPage: true });
  const download = page.waitForEvent("download");
  await page.getByText("Ekspor semua ke CSV").click();
  expect((await download).suggestedFilename()).toBe("lamaran.csv");
  await page.getByRole("button", { name: "Hapus", exact: true }).click();
  await page.getByRole("button", { name: "Hapus permanen" }).click();
  await expect(page.getByText("Belum ada lowongan")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Belum ada lowongan")).toBeVisible();
  expect(requests).toEqual([]);
});

test("T19 kegagalan penyimpanan tidak menghasilkan konfirmasi palsu", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.goto("/ruang-kerja");
  await expect(page.getByRole("alert")).toContainText("tidak bisa dibaca");
  await expect(page.getByRole("button", { name: "Tambah lowongan" })).toBeDisabled();
});
