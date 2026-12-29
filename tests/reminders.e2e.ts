import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { externalEntry } from "../packages/contracts/tracker";

const btn = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const now = "2026-12-21T01:00:00Z";
const entry = externalEntry(
  {
    title: "Product Design Intern",
    company: "Studio Karsa",
    stage: "preparing",
    source: "",
    note: "",
    sent: "",
    deadline: "2026-12-23",
  },
  now,
);
async function start(page: Page) {
  await page.clock.install({ time: new Date(now) });
  await page.goto("/lamaran");
  await page.evaluate(
    (row) => sessionStorage.setItem("mk:applications:v1", JSON.stringify([row])),
    entry,
  );
  await page.goto(`/lamaran/${entry.id}`);
  await btn(page, "Atur pengingat").press("Enter");
}
async function create(page: Page, kind: string, due: string) {
  await page.getByLabel("Jenis pengingat").selectOption(kind);
  await page.locator("#due").fill(`2026-12-21T${due}`);
  await btn(page, "Simpan pengingat").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function widthOk(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
test("reschedule, deliver once, read and cancel", async ({ page }, info) => {
  await start(page);
  await page.locator("#due").fill("2026-12-20T18:00");
  await btn(page, "Simpan pengingat").click();
  await expect(page.getByRole("alert")).toContainText("mendatang");
  await create(page, "test", "08:03");
  await btn(page, "Ubah").click();
  await create(page, "test", "08:10");
  await btn(page, "Tambah pengingat").click();
  await create(page, "interview", "14:30");
  await btn(page, "Beranda").click();
  await expect(page.locator(".mySchedule")).toContainText("Wawancara");
  await page.clock.fastForward(4 * 60000);
  await page.locator(".bell").click();
  await expect(page.locator(".fresh")).toHaveCount(0);
  await page.clock.fastForward(7 * 60000);
  await expect(page.locator(".fresh")).toHaveCount(1);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.reload();
  await expect(page.locator(".fresh")).toHaveCount(1);
  await widthOk(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath("notifications.png"), fullPage: true });
  await btn(page, "Belum dibaca (1)").click();
  await btn(page, "Tandai dibaca").click();
  await expect(page.locator(".fresh")).toHaveCount(0);
  await btn(page, "Ubah").click();
  await widthOk(page);
  await page.screenshot({ path: info.outputPath("edit-reminder.png") });
  await page.keyboard.press("Escape");
  await btn(page, "Batalkan").click();
  await btn(page, "Ya, batalkan").click();
  await page.reload();
  await expect(btn(page, "Semua (1)")).toBeVisible();
  await expect(page.locator(".remControls")).toHaveCount(0);
  await page.locator(".remLink").click();
  await expect(page.locator(".record")).toContainText(entry.title);
});
test("submission stops only registration, then retry failed delivery", async ({ page }) => {
  await start(page);
  await create(page, "apply", "08:08");
  await btn(page, "Tambah pengingat").click();
  await create(page, "interview", "08:09");
  await page.locator(".remLink").first().click();
  await btn(page, "Ubah tahap").click();
  await page.getByLabel("Tahap berikutnya").selectOption("submitted");
  await btn(page, "Saya sudah melamar").click();
  await page.locator(".bell").click();
  await expect(page.locator(".remLink")).toHaveCount(1);
  await expect(page.locator(".remLink")).toContainText("Wawancara");
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "mk:reminders:v1" && JSON.parse(value)[0]?.firedAt) {
        Storage.prototype.setItem = write;
        throw Error("retry");
      }
      return write.call(this, key, value);
    };
  });
  await page.clock.fastForward(10 * 60000);
  await expect(page.getByRole("alert")).toContainText("mencoba lagi");
  await page.clock.fastForward(16000);
  await expect(page.locator(".fresh")).toHaveCount(1);
  await btn(page, "Baca semua").click();
  await expect(page.locator(".fresh")).toHaveCount(0);
});
test("removing a bookmark clears its schedule", async ({ page }) => {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/jelajah");
  await btn(page, "Simpan Frontend Developer").click();
  await btn(page, "Tersimpan (1)").click();
  await btn(page, "Atur pengingat").click();
  await create(page, "apply", "09:00");
  await btn(page, "Tersimpan (1)").click();
  await btn(page, "Simpan Frontend Developer").click();
  await page.locator(".bell").click();
  await expect(page.getByText("Belum ada jadwal")).toBeVisible();
  await expect(page.locator(".remLink")).toHaveCount(0);
});

// Two same-origin documents in the same tab share sessionStorage. Simulate a
// crash after writing the inbox event, before the writer sees confirmation.
test("two local schedulers recover a lost acknowledgement without replay", async ({ page }) => {
  await start(page);
  await create(page, "test", "08:05");
  // Allow only this synthetic second scheduler to share the tab's sessionStorage.
  await page.route("**/notifikasi", async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    await route.fulfill({
      response,
      headers: {
        ...headers,
        "x-frame-options": "SAMEORIGIN",
        "content-security-policy":
          headers["content-security-policy"]?.replace(
            "frame-ancestors 'none'",
            "frame-ancestors 'self'",
          ) ?? "",
      },
    });
  });
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.src = "/notifikasi";
    frame.title = "Second scheduler";
    document.body.append(frame);
  });
  const second = page.frameLocator("iframe");
  await expect(second.locator(".remControls")).toHaveCount(1);
  for (const frame of page.frames()) {
    await frame.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        write.call(this, key, value);
        if (key === "mk:reminders:v1" && JSON.parse(value)[0]?.firedAt) {
          write.call(this, "test:writes", String(Number(this.getItem("test:writes")) + 1));
          throw Error("lost acknowledgement");
        }
      };
    });
  }
  await page.clock.fastForward(6 * 60000);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("test:writes"))).toBe("1");
  await page.clock.fastForward(20000);
  await expect(page.locator(".fresh")).toHaveCount(1);
  await expect(second.locator(".fresh")).toHaveCount(1);
  expect(await page.evaluate(() => sessionStorage.getItem("test:writes"))).toBe("1");
  await page.reload();
  await expect(page.locator(".fresh")).toHaveCount(1);
});

test("ekspor kalender dengan keyboard, pilihan jadwal dan privasi", async ({ page }, info) => {
  await start(page);
  await create(page, "test", "08:10");
  await btn(page, "Tambah pengingat").click();
  await create(page, "interview", "14:30");
  const open = btn(page, "Ekspor ke kalender");
  await open.press("Enter");
  const dialog = page.getByRole("dialog");
  const check = (name: RegExp) => dialog.getByRole("checkbox", { name });
  await check(/^Tes/).press("Space");
  await check(/^Wawancara/).press("Space");
  await expect(btn(page, "Unduh .ics (0)")).toBeDisabled();
  await check(/^Wawancara/).press("Space");
  await widthOk(page);
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("calendar.png") });
  async function download(count: number) {
    const ready = page.waitForEvent("download");
    await btn(page, `Unduh .ics (${count})`).press("Enter");
    const file = await ready;
    expect(file.suggestedFilename()).toBe("pengingat-magangkuy.ics");
    await expect(dialog).toHaveCount(0);
    return (await readFile(await file.path(), "utf8")).replaceAll("\r\n ", "");
  }
  const privateFile = await download(1);
  expect(privateFile).toContain("DTSTART:20261221T073000Z");
  expect(privateFile).not.toContain(entry.title);
  expect(privateFile).not.toContain(entry.company);
  expect(privateFile.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  await open.press("Enter");
  await check(/Sertakan nama/).press("Space");
  const all = await download(2);
  expect(all).toContain("Tes · Product Design Intern · Studio Karsa");
  expect(all.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  await page.clock.fastForward(11 * 60000);
  await expect(page.locator(".fresh")).toHaveCount(1);
  await open.press("Enter");
  await expect(check(/^Tes/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("ingatkan lagi mempertahankan posisi dan jenis, batal tidak menandai dibaca", async ({
  page,
}, info) => {
  await start(page);
  await create(page, "interview", "08:05");
  await page.clock.fastForward(6 * 60000);
  const again = btn(page, "Ingatkan lagi");
  await again.press("Enter");
  await expect(page.getByLabel("Jenis pengingat")).toHaveValue("interview");
  await expect(page.getByLabel("Jenis pengingat")).toBeDisabled();
  await btn(page, "Batal").click();
  await expect(page.locator(".fresh")).toHaveCount(1);
  await again.press("Enter");
  await btn(page, "1 jam lagi").press("Enter");
  await page.screenshot({ path: info.outputPath("remind-again.png") });
  await widthOk(page);
  await btn(page, "Simpan pengingat").press("Enter");
  await expect(page.locator(".fresh")).toHaveCount(0);
  const scheduled = page.getByRole("region", { name: "Terjadwal" });
  await expect(scheduled).toContainText("Wawancara");
  await expect(scheduled).toContainText(entry.title);
  await page.reload();
  await page.clock.fastForward(62 * 60000);
  await expect(page.locator(".fresh")).toHaveCount(1);
  await expect(btn(page, "Semua (2)")).toBeVisible();
  await expect(scheduled).toContainText("Belum ada jadwal");
});
