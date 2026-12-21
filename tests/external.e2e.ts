import { expect, type Page, test } from "@playwright/test";

const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const checkWidth = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
async function fill(page: Page) {
  await page.getByLabel("Posisi", { exact: true }).fill("Product Design Intern");
  await page.getByLabel("Perusahaan", { exact: true }).fill("Studio Karsa");
}
test("keyboard, errors, submitted history, link, corrections and filters", async ({
  page,
  context,
}, info) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/lamaran");
  await click(page, "Tambah eksternal");
  await click(page, "Simpan lamaran");
  await expect(page.locator("#title")).toBeFocused();
  await fill(page);
  await page.locator("#source").fill("javascript:void(0)");
  await click(page, "Simpan lamaran");
  await expect(page.locator("#source")).toBeFocused();
  await page.locator("#source").fill("https://jobs.example.org/design");
  await page.getByLabel("Persiapan").focus();
  await page.keyboard.press("ArrowRight");
  await click(page, "Simpan lamaran");
  await expect(page.locator("#sent")).toBeFocused();
  await page.locator("#sent").fill("2026-01-06");
  await page.locator("#deadline").fill("2027-01-31");
  await page.locator("#note").fill("Siapkan studi kasus untuk sesi wawancara.");
  await page.mouse.move(0, 0);
  await checkWidth(page);
  await page.screenshot({ path: info.outputPath("external.png"), fullPage: true });
  await page.locator("#title").press("Enter");
  await expect(page.locator(".record .stage")).toHaveText("Dilamar");
  await page.reload();
  await expect(page.locator(".history")).toContainText("6 Jan 2026");
  await expect(page.locator(".note p")).toContainText("studi kasus");
  await checkWidth(page);
  await page.screenshot({ path: info.outputPath("external-detail.png"), fullPage: true });
  await context.route("https://jobs.example.org/**", (route) => route.fulfill({ body: "Example" }));
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: /Buka jobs/ }).click();
  const tab = await popup;
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  await tab.close();
  await expect(page.locator(".history li")).toHaveCount(1);
  await click(page, "Edit lowongan");
  await page.locator("#company").fill("Karsa Digital");
  await click(page, "Simpan perubahan");
  await expect(page.locator(".record")).toContainText("Karsa Digital");
  await expect(page.locator(".history li")).toHaveCount(1);
  await expect(page.locator(".note p")).toContainText("studi kasus");
  await page.goto("/lamaran");
  await page.getByLabel("Filter sumber").selectOption("catalog");
  await expect(page.locator(".item")).toHaveCount(0);
  await page.getByLabel("Filter sumber").selectOption("external");
  await expect(page.locator(".item")).toHaveCount(1);
  expect(writes).toEqual([]);
});
test("minimal entry without a link, duplicate warning and explicit override", async ({ page }) => {
  await page.goto("/lamaran/baru");
  await fill(page);
  await click(page, "Simpan lamaran");
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
  const first = page.url();
  await page.goto("/lamaran/baru");
  await fill(page);
  await click(page, "Simpan lamaran");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#company")).toHaveValue("Studio Karsa");
  await click(page, "Simpan lamaran");
  await click(page, "Tetap simpan");
  await expect(page.locator(".record")).toBeVisible();
  expect(page.url()).not.toBe(first);
  await page.goto("/lamaran");
  await expect(page.locator(".item")).toHaveCount(2);
  await checkWidth(page);
});
