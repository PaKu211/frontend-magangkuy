import { expect, test } from "@playwright/test";

const campus = "00000000-0000-4000-8000-000000000001";
const company = "00000000-0000-4000-8000-000000000002";
const userId = "00000000-0000-4000-8000-000000000003";
const context = {
  userId,
  role: "campus_admin",
  mfa: true,
  campuses: [
    { id: campus, name: "Kampus uji", companies: [{ id: company, name: "Mitra tanpa akun" }] },
  ],
};

test("admin publishes by keyboard and session changes clear the form", async ({ page }) => {
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me/publishing", (route) => route.fulfill({ json: context }));
  const writes: { body: Record<string, unknown>; key: string | undefined }[] = [];
  await page.route(`**/api/v1/campuses/${campus}/publications`, async (route) => {
    writes.push({
      body: route.request().postDataJSON(),
      key: route.request().headers()["idempotency-key"],
    });
    await route.fulfill({
      status: writes.length === 1 ? 503 : 201,
      json:
        writes.length === 1
          ? { error: { code: "PUBLISHING_UNAVAILABLE" } }
          : { id: company, version: 1 },
    });
  });
  await page.goto("/publikasi");
  await page.getByLabel("Judul", { exact: true }).fill("Pendaftaran magang dibuka");
  await page.getByLabel("Isi pengumuman").fill("Informasi untuk mahasiswa.");
  await page.getByLabel("Dasar / alasan").fill("Persetujuan publikasi");
  const submit = page.getByRole("button", { name: "Terbitkan ke publik" });
  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Isian tetap disimpan");
  await expect(page.getByLabel("Judul", { exact: true })).toHaveValue("Pendaftaran magang dibuka");
  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Publikasi berhasil diterbitkan.");
  expect(writes).toHaveLength(2);
  expect(writes[0]?.key).toBe(writes[1]?.key);
  expect(writes[1]?.body.kind).toBe("announcement");
  await page.getByRole("combobox", { name: "Jenis", exact: true }).selectOption("listing");
  await page.getByLabel("Judul", { exact: true }).fill("Intern");
  await page.getByRole("combobox", { name: "Mitra", exact: true }).selectOption(company);
  await page.getByLabel("Deskripsi tugas").fill("Tugas sintetis");
  await page.getByLabel("Persyaratan", { exact: true }).fill("Syarat sintetis");
  await page.getByLabel("Kota", { exact: true }).fill("Jakarta");
  await page.getByLabel("Tautan pendaftaran mitra").fill("https://example.org/jobs");
  await page.getByLabel("Tenggat pendaftaran (WIB)").fill("2099-01-01T12:00");
  await page.getByLabel("Dasar / alasan").fill("Izin mitra");
  await submit.click();
  await expect(page.getByRole("status")).toHaveText("Publikasi berhasil diterbitkan.");
  expect(writes[2]?.body.closesAt).toBe("2099-01-01T05:00:00.000Z");
  expect(writes[2]?.body.companyId).toBe(company);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel("Judul", { exact: true }).fill("Isian privat");
  await page.evaluate(() => window.dispatchEvent(new Event("magangkuy:session-changed")));
  await expect(page.getByRole("alert")).toContainText("Sesi berubah");
  await expect(page.getByLabel("Judul", { exact: true })).toHaveCount(0);
});

test("public announcements escape content and unauthorized roles have no form", async ({
  page,
}) => {
  await page.route("**/api/v1/announcements", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: company,
            campus: "Kampus uji",
            title: "Info",
            body: "<script>window.injected=true</script>",
            publishedAt: "2026-12-24T00:00:00.000Z",
          },
        ],
      },
    }),
  );
  await page.goto("/pengumuman");
  await expect(page.getByRole("heading", { name: "Info", exact: true })).toBeVisible();
  await expect(page.locator(".announcementBody")).toHaveText(
    "<script>window.injected=true</script>",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me/publishing", (route) =>
    route.fulfill({ json: { ...context, role: "student", campuses: [] } }),
  );
  await page.goto("/publikasi");
  await expect(page.getByText("Siswa / mahasiswa", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Terbitkan ke publik" })).toHaveCount(0);
});

test("saving a company keeps the selected campus and publication kind", async ({ page }) => {
  const secondCampus = "00000000-0000-4000-8000-000000000004";
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me/publishing", (route) =>
    route.fulfill({
      json: {
        ...context,
        campuses: [...context.campuses, { id: secondCampus, name: "Kampus kedua", companies: [] }],
      },
    }),
  );
  let writes = 0;
  await page.route(`**/api/v1/campuses/${secondCampus}/publications`, (route) => {
    writes++;
    expect(route.request().postDataJSON()).toMatchObject({ kind: "company" });
    return route.fulfill({ status: 201, json: { id: company, version: 1 } });
  });
  await page.goto("/publikasi");
  await page.getByRole("combobox", { name: "Kampus", exact: true }).selectOption(secondCampus);
  await page.getByRole("combobox", { name: "Jenis", exact: true }).selectOption("company");
  for (const name of ["Mitra pertama", "Mitra kedua"]) {
    await page.getByLabel("Nama perusahaan").fill(name);
    await page.getByLabel("Dasar / alasan").fill("Verifikasi kampus");
    await page.getByRole("button", { name: "Simpan mitra terverifikasi" }).click();
    await expect(page.getByRole("status")).toContainText("Mitra berhasil didaftarkan");
    await expect(page.getByLabel("Nama perusahaan")).toHaveValue("");
    await expect(page.getByRole("combobox", { name: "Kampus", exact: true })).toHaveValue(
      secondCampus,
    );
    await expect(page.getByRole("combobox", { name: "Jenis", exact: true })).toHaveValue("company");
  }
  expect(writes).toBe(2);
});

test("Keenable sources require explicit selection and review", async ({ page }) => {
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me/publishing", (route) => route.fulfill({ json: context }));
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
  });
  await page.goto("/publikasi");
  await page.getByRole("combobox", { name: "Jenis", exact: true }).selectOption("listing");
  await page.getByText("Impor kandidat Keenable (opsional)").press("Enter");
  const upload = async (sourceUrl: string) =>
    page.getByLabel("Berkas JSON kandidat").setInputFiles({
      name: "sources.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([{ title: "Analis", sourceUrl }])),
    });
  await upload("javascript:alert(1)");
  await expect(page.getByText(/Berkas tidak valid/)).toBeVisible();
  await upload("https://example.org/jobs");
  const choose = page.getByRole("button", { name: "Pilih Analis" });
  await choose.press("Enter");
  await expect(page.getByLabel("Judul", { exact: true })).toHaveValue("Analis");
  await expect(page.getByLabel("Tautan pendaftaran mitra")).toHaveValue("https://example.org/jobs");
  await choose.press("Enter");
  await expect(page.getByText(/Kosongkan judul/)).toBeVisible();
  expect(writes).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
