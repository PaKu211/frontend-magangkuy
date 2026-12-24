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
