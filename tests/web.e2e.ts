import { expect, test } from "@playwright/test";

test("catalogue, session bookmarks and health", async ({ page, request }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await request.get("/api/v1/health");
  expect(await res.json()).toEqual({ status: "ok" });
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(18);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("catalog.png"), fullPage: false });
  const input = page.getByRole("searchbox");
  await input.fill("BANDUNG");
  await expect(page.getByRole("article")).toHaveCount(2);
  const save = page.getByRole("button", { name: "Simpan Product Designer" });
  await save.press("Enter");
  await page.getByRole("button", { name: "Tersimpan (1)" }).click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await save.click();
  await expect(page.getByText("Belum ada lowongan tersimpan.")).toBeVisible();
  await page.getByText("Jelajahi lowongan").click();
  await input.fill("no-result");
  await page.getByText("Hapus pencarian").click();
  await expect(page.getByRole("article")).toHaveCount(18);
  expect(errors).toEqual([]);
});

test("combine filters, sort, return to exact results and undo removal", async ({ page }) => {
  await page.goto("/jelajah");
  await expect(page.getByRole("article")).toHaveCount(18);
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Remote", { exact: true }).check();
  await dialog.getByLabel("Hybrid", { exact: true }).check();
  await dialog.getByLabel("Teknologi", { exact: true }).check();
  await dialog.getByRole("button", { name: /Tampilkan/ }).click();
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.getByLabel("Urutkan").selectOption("pay");
  await expect(page.getByRole("article").first()).toContainText("Mobile Developer");
  const url = page.url();
  const link = page.getByRole("link", { name: "Frontend Developer" });
  await link.focus();
  const y = await page.evaluate(() => window.scrollY);
  await link.press("Enter");
  await expect(dialog).toContainText("Persyaratan");
  await dialog.getByRole("button", { name: "Simpan Frontend Developer" }).click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(url);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(5);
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
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.goto("/lowongan/unknown");
  await expect(dialog).toContainText("Lowongan tidak ditemukan");
  await dialog.getByRole("button", { name: "Tutup" }).click();
  await expect(page.getByRole("article")).toHaveCount(18);
});

test("persistent catalogue filters by skill and keeps deadlines, amounts and links accurate", async ({
  page,
}, info) => {
  const job = {
    id: "12233a26-c6a1-40d9-b03b-004e570c8810",
    title: "Data Engineer",
    company: "Studio Karsa",
    city: "Tangerang Selatan",
    mode: "Hybrid",
    durationWeeks: null,
    pay: 2000000,
    verified: true,
    field: "Teknologi",
    deadline: "2030-02-02",
    published: "2030-01-15T02:00:00Z",
    skills: ["SQL", "Python"],
    task: "Bangun alur pemrosesan data.",
    requirement: "Menguasai SQL.",
    benefits: "Mentoring",
    logo: 1,
    live: {
      asOf: "2030-02-01",
      version: 1,
      closesAt: "2030-02-02T08:30:00Z",
      expired: false,
      channel: "redirect",
      url: "https://example.org/jobs",
      payType: "paid",
      min: "2000000",
      max: "3000000",
      period: "month",
    },
  };
  await page.clock.install({ time: new Date("2030-02-02T08:29:00Z") });
  await page.route("**/api/v1/listings?*", (route) =>
    route.fulfill({ json: { items: [job], persistent: true, nextCursor: null } }),
  );
  await page.goto("/jelajah");
  const filteredResponse = page.waitForResponse(
    (r) => new URL(r.url()).searchParams.get("q") === "SQL",
  );
  await page.getByRole("searchbox").fill("SQL");
  await filteredResponse;
  await expect(page.getByText("1 hari lagi")).toBeVisible();
  await page.getByRole("link", { name: "Data Engineer" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Rp2.000.000 – Rp3.000.000 / bulan");
  await expect(dialog).toContainText(/15[.:]30/);
  await expect(dialog.getByRole("link", { name: /Buka pendaftaran/ })).toHaveAttribute(
    "href",
    job.live.url,
  );
  await page.evaluate(() => document.fonts.ready);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("live.png") });
  await page.clock.fastForward(60000);
  await expect(dialog.getByText("Pendaftaran sudah ditutup.")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Buka pendaftaran/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  job.live.expired = true;
  await page.getByText("Perbarui katalog").click();
  await expect(page.getByText("Ditutup", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Data Engineer" }).click();
  await expect(dialog.getByRole("link", { name: /Buka pendaftaran/ })).toHaveCount(0);
});

test("live pages load on request and retry without losing the first result", async ({
  page,
}, info) => {
  const fixture = await (await page.request.get("/api/v1/listings")).json();
  let attempts = 0;
  await page.route("**/api/v1/listings?*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    if (q.has("cursor") && ++attempts === 1) return route.fulfill({ status: 503 });
    const more = q.has("cursor"),
      filtered = q.has("q");
    return route.fulfill({
      json: {
        persistent: true,
        facets: { mode: ["Hybrid", "Remote"] },
        total: filtered ? 1 : 2,
        items: [fixture.items[more || filtered ? 1 : 0]],
        nextCursor: more || filtered ? null : fixture.items[0].id,
      },
    });
  });
  await page.goto("/jelajah");
  const next = page.getByRole("button", { name: "Muat lebih banyak" });
  await expect(next).toBeVisible();
  expect(attempts).toBe(0);
  await next.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("paging.png"), fullPage: true });
  await next.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.locator("article h3 a").last()).toBeFocused();
  await page.getByRole("searchbox").fill("Designer");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText(fixture.items[1].title);
});

test("catalogue reserves the result grid while the first page is loading", async ({ page }) => {
  await page.route("**/api/v1/listings?*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.continue();
  });
  await page.goto("/jelajah");
  await expect(page.locator(".grid[aria-busy='true'] .sk")).toHaveCount(12);
  await expect(page.getByRole("article")).toHaveCount(18);
});

test("mobile navigation stays in two rows after fonts load", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/jelajah");
  await expect(page.locator("nav button")).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  const rows = await page
    .locator("nav button")
    .evaluateAll(
      (buttons) =>
        new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top))).size,
    );
  expect(rows).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
