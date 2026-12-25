import { expect, test } from "@playwright/test";

test("T17–18 student complaint, independent review and audit by keyboard", async ({
  page,
}, info) => {
  const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
  const width = async () =>
    expect(
      await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll("dialog,.panelbody")].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      ),
    ).toBe(true);
  await page.goto("/simulasi-internal");
  await press("Laporkan lowongan");
  await width();
  await page.getByLabel("Keterangan").fill("Tautan contoh tidak sesuai");
  await press("Kirim pengaduan");
  await expect(page.getByText(/Pengaduan diterima/)).toBeVisible();
  await page.getByRole("link", { name: "Portal kampus" }).press("Enter");
  await expect(page.getByText("Disembunyikan")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await width();
  await page.screenshot({ path: info.outputPath("campus.png"), fullPage: true });
  await press("Terbitkan");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press("Pengaduan (1)");
  await expect(page.getByText("Tautan contoh tidak sesuai")).toBeVisible();
  await width();
  await press("Selesaikan");
  await width();
  await page.getByLabel("Alasan keputusan").fill("Tautan telah diperiksa");
  await press("Simpan keputusan");
  await page.reload();
  await press("Audit");
  await expect(page.getByText("Tautan telah diperiksa")).toBeVisible();
  await width();
  await page.getByRole("link", { name: "Tampilan mahasiswa" }).press("Enter");
  await expect(page.getByText(/Pengaduan selesai/)).toBeVisible();
});

test("T18 publishes a listing, verifies a partner and suspends a member", async ({ page }) => {
  const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
  async function decide(name: string) {
    await press(name);
    await page.getByLabel("Alasan keputusan").fill("Pemeriksaan contoh selesai");
    await press("Simpan keputusan");
    await expect(page.getByRole("status")).toContainText("Keputusan tersimpan");
  }
  await page.goto("/kampus");
  await decide("Terbitkan");
  await expect(page.getByText("0 menunggu keputusan")).toBeVisible();
  await press("Mitra");
  await decide("Verifikasi");
  await expect(page.getByText("Terverifikasi", { exact: true })).toHaveCount(2);
  await press("Anggota");
  await decide("Tangguhkan");
  await expect(page.getByText("Ditangguhkan", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tampilan mahasiswa" }).press("Enter");
  await expect(page.getByText("People Operations Intern", { exact: true })).toBeVisible();
});

test("published position receives a candidate only after explicit recruiter assignment", async ({
  page,
}, info) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const title = "Analis Produk";
  await page.goto("/mitra");
  await btn("Buat lowongan").click();
  for (const [key, val] of Object.entries({
    title,
    city: "Serang",
    pay: "Berbayar",
    description: "Riset produk",
    requirements: "SQL",
  }))
    await page.locator(`form [name=${key}]`).fill(val);
  await btn("Simpan draf").click();
  const job = page.locator("article").filter({ hasText: title });
  await job.getByText("Ajukan").click();
  await btn("Ajukan ke kampus").click();
  await expect(job).toContainText("Dalam tinjauan");
  const confirm = async () => {
    await page.getByLabel("Alasan keputusan").fill("Penanggung jawab seleksi dikonfirmasi");
    await btn("Simpan keputusan").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  await page.goto("/kampus");
  await job.getByText("Terbitkan").click();
  await confirm();
  await page.goto("/simulasi-internal");
  await page.locator(".ptRow").filter({ hasText: title }).getByText("Lihat & lamar").click();
  await page.getByLabel("Versi CV").selectOption("sample");
  await page.getByRole("checkbox").check();
  await btn("Kirim simulasi").click();
  await expect(btn("Riwayat")).toBeVisible();
  await page.goto("/mitra");
  await expect(job).toContainText("Belum ditugaskan");
  await page.goto("/kampus");
  await btn("Perekrut").press("Enter");
  await btn("Belum ada perekrut").click();
  const member = page
    .locator(".staffCard")
    .filter({ hasText: title })
    .locator(".staffMember")
    .filter({ hasText: "Nara Contoh" });
  await expect(member).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("staff.png"), fullPage: true });
  await member.getByText("Tugaskan").click();
  await confirm();
  await page.goto("/mitra");
  await job.getByText("1 kandidat").click();
  await expect(page.getByText("Alya Contoh")).toBeVisible();
  await page.goto("/kampus");
  await btn("Perekrut").click();
  await member.getByText("Cabut akses").click();
  await confirm();
  await btn("Audit").click();
  await expect(page.getByText(/Akses dicabut.*Nara/)).toBeVisible();
  await page.goto("/mitra");
  await expect(job).toContainText("Belum ditugaskan");
  await btn("Kandidat").click();
  await expect(page.getByText("Dara Contoh")).toBeVisible();
  await expect(page.getByText("Alya Contoh")).toHaveCount(0);
});

test("account refresh removes revoked candidates and never falls back to lab data", async ({
  page,
}, info) => {
  await page.goto("/akun/mahasiswa");
  await expect(page.getByRole("alert")).toContainText("Sesi akun belum tersedia");
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  let enabled = false;
  const id = "a0000000-0000-4000-8000-000000000001";
  await page.route("**/api/v1/**", (route) => {
    const req = route.request();
    if (req.headers().authorization !== "Bearer synthetic") return route.fulfill({ status: 401 });
    if (req.url().endsWith("/me"))
      return route.fulfill({
        json: { data: { id, displayName: "Mitra", timezone: "UTC", memberships: [] }, version: 1 },
      });
    if (req.url().endsWith("/staffing"))
      return route.fulfill({
        json: {
          staffing: [
            {
              id,
              title: "Analis Produk",
              company: "Studio Karsa",
              state: "published",
              version: 1,
              team: [
                { id: "1", name: "Nara Contoh", enabled },
                { id: "2", name: "Bagas Contoh", enabled: false },
              ],
            },
          ],
        },
      });
    if (req.url().endsWith("/assignments") && req.method() === "PATCH") {
      enabled = req.postDataJSON().grant && req.headers()["if-match"] === '"1"';
      return route.fulfill({ json: { version: 2 } });
    }
    if (req.url().endsWith("/candidates") && enabled)
      return route.fulfill({
        json: {
          items: [
            { id, name: "Alya Contoh", stage: "submitted", version: 1, program: null, files: [] },
          ],
        },
      });
    return route.fulfill({ status: 404 });
  });
  await page.goto(`/akun/kampus/${id}`);
  const assign = page.getByRole("button", { name: "Tugaskan" }).first();
  await expect(assign).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("portal.png"), fullPage: true });
  await assign.press("Enter");
  await page.getByLabel("Alasan keputusan").fill("Rotasi tim");
  await page.getByRole("button", { name: "Simpan keputusan" }).press("Enter");
  await expect(page.getByText("Memiliki akses")).toBeVisible();
  await page.goto(`/akun/mitra/${id}`);
  await expect(page.getByRole("heading", { name: "Alya Contoh" })).toBeVisible();
  await page.getByRole("searchbox").fill("Alya");
  await page.evaluate(() => window.dispatchEvent(new Event("magangkuy:session-changed")));
  await expect(page.getByText("Alya Contoh")).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("Sesi akun belum tersedia");
  await page.getByRole("button", { name: "Perbarui" }).press("Enter");
  await expect(page.getByRole("searchbox")).toHaveValue("");
  enabled = false;
  await page.getByRole("button", { name: "Perbarui" }).click();
  await expect(page.getByRole("alert")).toContainText("Akses tidak tersedia");
  await expect(page.getByText("Alya Contoh")).toHaveCount(0);
});
