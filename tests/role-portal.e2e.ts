import { expect, test } from "@playwright/test";

const userId = "00000000-0000-4000-8000-000000000001";
const orgId = "00000000-0000-4000-8000-000000000002";
const roles = [
  {
    role: "student",
    membership: "student",
    heading: "Portal siswa / mahasiswa",
    link: "Lamaran akun saya",
    excluded: "Lowongan dan kandidat saya",
  },
  {
    role: "campus_admin",
    membership: "campus_admin",
    heading: "Portal admin kampus",
    link: "Pengumuman, lowongan dan mitra",
    excluded: "Lamaran akun saya",
  },
  {
    role: "company",
    membership: "recruiter",
    heading: "Portal perusahaan",
    link: "Lowongan dan kandidat saya",
    excluded: "Pengumuman, lowongan dan mitra",
  },
] as const;

for (const row of roles) {
  test(`${row.role}: scoped navigation, keyboard and session invalidation`, async ({ page }) => {
    await page.addInitScript(() => {
      window.magangkuySession = async () => "synthetic";
    });
    await page.route("**/api/v1/me/access", (route) =>
      route.fulfill({
        json: {
          userId,
          role: row.role,
          mfa: true,
          memberships: [{ orgId, role: row.membership }],
        },
      }),
    );
    await page.goto("/portal");
    await expect(page.getByRole("heading", { name: row.heading, exact: true })).toBeVisible();
    const link = page.getByRole("link", { name: row.link, exact: true });
    await expect(link).toBeVisible();
    await expect(page.getByRole("link", { name: row.excluded, exact: true })).toHaveCount(0);
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toMatch(/A|BUTTON/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.evaluate(() => window.dispatchEvent(new Event("magangkuy:session-changed")));
    await expect(page.getByRole("alert")).toContainText("Sesi berubah");
    await expect(link).toHaveCount(0);
  });
}

test("unassigned or revoked roles cannot see privileged navigation; failures have retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  let role: string | null = null;
  let status = 200;
  await page.route("**/api/v1/me/access", (route) =>
    route.fulfill({
      status,
      json:
        status === 200
          ? { userId, role, mfa: false, memberships: [] }
          : { error: { code: "FORBIDDEN" } },
    }),
  );
  await page.goto("/portal");
  await expect(page.getByText("Peran akun belum ditetapkan.", { exact: false })).toBeVisible();
  role = "campus_admin";
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Keanggotaan aktif belum tersedia");
  await expect(page.getByRole("link", { name: "Pengumuman, lowongan dan mitra" })).toHaveCount(0);
  status = 403;
  await page.getByRole("button", { name: "Muat ulang hak akses" }).click();
  await expect(page.getByRole("alert")).toContainText("Hak akses akun belum tersedia");
});

test("F14 draf perusahaan, pengajuan dan tinjauan kampus dengan keyboard", async ({ page }) => {
  test.skip(!process.env.MK_INTERNAL_E2E, "Build internal diperlukan");
  const campus = "00000000-0000-4000-8000-000000000003",
    id = "00000000-0000-4000-8000-000000000004";
  let admin = false,
    state = "draft",
    version = 1;
  let data: Record<string, unknown> | undefined;
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me", (r) =>
    r.fulfill({
      json: {
        data: { id: userId, displayName: "Uji", timezone: "UTC", memberships: [] },
        version: 1,
      },
    }),
  );
  await page.route("**/api/v1/me/access", (r) =>
    r.fulfill({
      json: {
        userId,
        role: admin ? "campus_admin" : "company",
        mfa: true,
        memberships: [
          { orgId: admin ? campus : orgId, role: admin ? "campus_admin" : "recruiter" },
        ],
      },
    }),
  );
  await page.route("**/api/v1/partner/drafts", (r) =>
    r.fulfill({
      json: {
        scopes: [{ org: orgId, campus, company: "Demo", name: "Kampus" }],
        listings: data
          ? [{ ...data, id, version, state, reason: null, company: "Demo", campusName: "Kampus" }]
          : [],
      },
    }),
  );
  await page.route("**/api/v1/partner/listings", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toMatchObject({ org: orgId, campus });
    data = body.data;
    return r.fulfill({ status: 201, json: { id, version } });
  });
  await page.route(`**/api/v1/partner/listings/${id}/submit`, (r) => {
    expect(r.request().headers()["if-match"]).toBe('"1"');
    state = "pending";
    version++;
    return r.fulfill({ json: { id, version } });
  });
  await page.route(`**/api/v1/campuses/${campus}/reviews`, (r) => {
    if (r.request().method() === "GET")
      return r.fulfill({
        json: {
          items:
            state === "pending"
              ? [
                  {
                    ...data,
                    id,
                    version,
                    company: "Demo",
                    mode: "hybrid",
                    closesAt: "2099-01-01T17:00:00Z",
                  },
                ]
              : [],
        },
      });
    expect(r.request().postDataJSON()).toEqual({
      listingId: id,
      decision: "published",
      reason: "Valid",
    });
    expect(r.request().headers()["if-match"]).toBe('"2"');
    state = "published";
    return r.fulfill({ json: { id, version: ++version } });
  });
  const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
  await page.goto("/portal");
  await press("Kelola draf perusahaan");
  await page.getByText("Buat draf lowongan").press("Enter");
  await page.getByLabel("Perusahaan dan kampus").selectOption(`${orgId}:${campus}`);
  for (const [field, value] of Object.entries({
    title: "Analis",
    city: "Bandung",
    weeks: "12",
    pay: "Contoh",
    description: "Tugas",
    requirements: "Syarat",
    deadline: "2099-01-01",
  }))
    await page.locator(`form [name=${field}]`).fill(value);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await press("Simpan draf");
  await press("Ajukan versi tersimpan ke kampus");
  await expect(page.getByText("Analis · Dalam tinjauan")).toBeVisible();
  admin = true;
  await page.reload();
  await press("Muat pengajuan lowongan");
  await page.locator("select[name=decision]").selectOption("published");
  await page.getByLabel("Alasan keputusan").fill("Valid");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await press("Simpan keputusan");
  await expect(page.getByText("Tidak ada pengajuan untuk ditinjau.")).toBeVisible();
  expect(state).toBe("published");
});

for (const row of roles.filter((r) => r.role !== "student")) {
  test(`${row.role}: MFA kedaluwarsa menutup akses organisasi`, async ({ page }) => {
    await page.addInitScript(() => {
      window.magangkuySession = async () => "synthetic";
    });
    await page.route("**/api/v1/me/access", (route) =>
      route.fulfill({
        json: {
          userId,
          role: row.role,
          mfa: false,
          memberships: [{ orgId, role: row.membership }],
        },
      }),
    );
    await page.goto("/portal");
    await expect(page.getByRole("status")).toContainText("Verifikasi MFA terbaru");
    await expect(page.getByRole("link", { name: row.link, exact: true })).toHaveCount(0);
    await expect(page.locator("form")).toHaveCount(0);
  });
}
