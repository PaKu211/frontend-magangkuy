import { expect, test } from "@playwright/test";

test("Relay: persyaratan berubah tanpa mengganti posisi dan simpan hanya dengan izin", async ({
  page,
}) => {
  await page.goto("/relay");
  await expect(page.getByText(/1 website actions connected/)).toBeAttached();
  await expect(page.getByRole("heading", { name: "Product Designer", exact: true })).toBeVisible({
    timeout: 2500,
  });
  await expect(page.getByText("Durasi memenuhi batas")).toBeVisible();
  const select = page.getByLabel("Batas minimum");
  await select.focus();
  await select.press("ArrowDown");
  await select.press("Enter");
  await expect(page.getByText("Kurang 4 minggu")).toBeVisible();
  await expect(page.getByText("Pembimbing belum dikonfirmasi")).toBeVisible();
  await expect(page.locator("[data-nsdeploy-ui] .ns-input").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Catat persiapan" }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("mk:applications:v1"))).toBeNull();
  await page.getByRole("button", { name: "Ya, catat di tab ini" }).click();
  await page.getByRole("link", { name: "Buka catatan" }).click();
  await expect(page.getByRole("heading", { name: "Product Designer", exact: true })).toBeVisible();
});
