import { expect, test } from "@playwright/test";
import { createEntry } from "../packages/contracts/tracker";

test("T05 saved progress filters survive detail and reload without changing applications", async ({
  page,
}, info) => {
  const { items } = await (await page.request.get("/api/v1/listings")).json();
  const jobs = items.slice(0, 2);
  const records = [createEntry(jobs[0], "2026-12-21T12:00:00Z")];
  await page.addInitScript(
    ({ ids, records }) => {
      if (!sessionStorage.getItem("mk:example:saved:v1")) {
        sessionStorage.setItem("mk:example:saved:v1", JSON.stringify(ids));
        sessionStorage.setItem("mk:applications:v1", JSON.stringify(records));
      }
    },
    { ids: [jobs[0].id, jobs[1].id], records },
  );
  await page.goto("/tersimpan");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(btn("Semua 2")).toHaveAttribute("aria-pressed", "true");
  await btn("Belum dicatat 1").press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText(jobs[1].title);
  await page.getByRole("searchbox").fill("tidak-ada-hasil");
  await btn("Hapus pencarian").press("Enter");
  await expect(btn("Belum dicatat 1")).toHaveAttribute("aria-pressed", "true");
  await btn("Sudah dicatat 1").press("Space");
  await page.getByRole("link", { name: jobs[0].title, exact: true }).press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/tersimpan\?progress=tracked/);
  await page.reload();
  await expect(btn("Sudah dicatat 1")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("saved.png") });
  await btn(`Simpan ${jobs[0].title}`).press("Enter");
  await btn("Lihat semua simpanan").press("Enter");
  await expect(page.getByRole("article")).toContainText(jobs[1].title);
  await expect(btn("Sudah dicatat 0")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(sessionStorage.getItem("mk:applications:v1") ?? "[]")),
  ).toEqual(records);
});

test("T05 missing saved listings can return on refresh", async ({ page }) => {
  const { items } = await (await page.request.get("/api/v1/listings")).json();
  const job = items[0];
  await page.addInitScript(
    (id) => sessionStorage.setItem("mk:example:saved:v1", JSON.stringify([id])),
    job.id,
  );
  await page.route(
    "**/api/v1/listings?*",
    (route) => route.fulfill({ json: { items: [], nextCursor: null } }),
    { times: 1 },
  );
  await page.goto("/tersimpan");
  await expect(page.getByText(/1 simpanan belum ditemukan/)).toBeVisible();
  await expect(page.getByText("Belum ada lowongan tersimpan.")).toHaveCount(0);
  await page.getByRole("button", { name: "Periksa lagi" }).press("Enter");
  await expect(page.getByRole("article")).toContainText(job.title);
  await expect(page.getByRole("button", { name: "Belum dicatat 1" })).toBeVisible();
  await expect(page.getByText(/1 simpanan belum ditemukan/)).toHaveCount(0);
});
