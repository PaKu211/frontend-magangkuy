import { expect, type Page, test } from "@playwright/test";
import { externalEntry, revise } from "../packages/contracts/tracker";

const btn = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const widthOk = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const now = "2026-12-21T14:00:00Z";
function opportunity(title: string, company: string, deadline: string) {
  return externalEntry(
    { title, company, deadline, source: "", stage: "preparing", sent: "", note: "" },
    now,
  );
}
test("empty home, keyboard, saved deadline and tracker handoff", async ({ page }) => {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/jelajah");
  await btn(page, "Beranda").press("Enter");
  await expect(btn(page, "Catat lamaran luar")).toBeVisible();
  await widthOk(page);
  await btn(page, "Jelajahi lowongan").click();
  await btn(page, "Simpan Frontend Developer").click();
  await btn(page, "Beranda").click();
  await expect(page.locator(".kpiCard .num")).toHaveText(["1", "0", "0", "0"]);
  await page.locator(".dueRow").click();
  await page.getByRole("dialog").getByRole("button", { name: "Catat lamaran" }).click();
  await btn(page, "Beranda").click();
  await expect(page.locator(".dueRow")).toHaveCount(1);
  await page.locator(".dueRow").press("Enter");
  await expect(page.locator(".record .stage")).toHaveText("Persiapan");
  await btn(page, "Ubah tahap").click();
  await page.getByLabel("Tahap berikutnya").selectOption("submitted");
  await btn(page, "Saya sudah melamar").click();
  await btn(page, "Beranda").click();
  await expect(page.locator(".kpiCard .num")).toHaveText(["1", "1", "0", "0"]);
  await expect(page.locator(".dueRow")).toHaveCount(0);
  await page.locator(".updates button").first().click();
  await expect(page.locator(".record .stage")).toHaveText("Dilamar");
  await btn(page, "Beranda").click();
  await btn(page, "Tambah lamaran").click();
  await expect(page).toHaveURL(/lamaran\/baru$/);
});
test("WIB midnight moves deadlines once and local data survives catalog failure", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-21T16:58:00Z") });
  const row = opportunity("Data Analyst", "Awan Data", "");
  const sent = revise(row, 1, { type: "stage", stage: "submitted" }, "2026-12-21T15:00:00Z");
  const rows = [
    opportunity("Product Design Intern", "Studio Karsa", "2026-12-20"),
    opportunity("Backend Developer", "Nusa Digital", "2026-12-21"),
    opportunity("UX Research Intern", "Temu Labs", "2026-12-22"),
    revise(sent, 2, { type: "stage", stage: "interview" }, "2026-12-21T16:00:00Z"),
  ];
  await page.addInitScript((data) => {
    sessionStorage.setItem("mk:applications:v1", JSON.stringify(data));
    sessionStorage.setItem(
      "mk:example:saved:v1",
      JSON.stringify(["a0000000-0000-4000-8000-000000000001"]),
    );
  }, rows);
  await page.route("**/api/v1/listings**", (route) => route.abort(), { times: 1 });
  await page.goto("/beranda");
  await expect(page.locator(".dueRow")).toHaveCount(3);
  await page.locator(".deadlines").getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.locator(".dueRow")).toHaveCount(4);
  await expect(page.locator(".agenda h3 span")).toHaveText(["1", "1", "2"]);
  await page.evaluate(() => document.fonts.ready);
  await widthOk(page);
  await page.screenshot({ path: info.outputPath("dashboard.png"), fullPage: true });
  await page.clock.pauseAt(new Date("2026-12-21T16:59:59Z"));
  await page.clock.fastForward(1000);
  await expect(page.locator(".agenda h3 span")).toHaveText(["2", "1", "1"]);
  await expect(page.getByRole("region", { name: "Hari ini" })).toContainText("UX Research Intern");
  await expect(page.locator(".dueRow")).toHaveCount(4);
});

test("start from an open position on home and return by keyboard", async ({ page }) => {
  await page.goto("/beranda");
  const positions = page.locator(".highlightsGrid button");
  await expect(positions).toHaveCount(3);
  await widthOk(page);
  await positions.first().press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/beranda$/);
  await expect(positions.first()).toBeVisible();
});
