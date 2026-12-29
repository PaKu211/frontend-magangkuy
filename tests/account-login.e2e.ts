import { expect, test } from "@playwright/test";

test.skip(!process.env.MK_LOGIN_E2E, "Use pnpm test:account with the isolated identity fixture");
const id = "00000000-0000-4000-8000-00000000001a";
test("M18.3 masuk dan daftar hanya membawa UUID publik", async ({ page }) => {
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/listings"))
      return route.fulfill({
        json: {
          persistent: true,
          nextCursor: null,
          items: [
            {
              id,
              title: "Analis",
              company: "Demo",
              skills: [],
              live: {
                expired: false,
                channel: "internal",
                version: 1,
                closesAt: "2020-01-01T00:00:00Z",
              },
            },
          ],
        },
      });
    if (path.endsWith("/me"))
      return route.fulfill({
        json: { data: { id, displayName: "A", timezone: "UTC", memberships: [] }, version: 1 },
      });
    if (path.endsWith("/bookmarks") || path.endsWith("/applications"))
      return route.fulfill({ json: { items: [], nextCursor: null } });
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto(`/masuk?lowongan=${id}&redirect_url=https://example.org&catatan=x#privat`);
  await expect(page.getByText("Kembali ke detail lowongan")).toHaveAttribute(
    "href",
    `https://catalog.example/lowongan/${id}`,
  );
  await page.getByText("Belum punya akun? Daftar").press("Enter");
  await expect(page).toHaveURL(`/daftar?lowongan=${id}`);
  await expect(page.getByText("Sudah punya akun? Masuk")).toHaveAttribute(
    "href",
    `/masuk?lowongan=${id}`,
  );
  await page.getByText("Daftar sintetis").press("Enter");
  await expect(page).toHaveURL(`/ruang-kerja?lowongan=${id}`);
  await expect(page.getByText("Simpan Analis ke akun")).toBeVisible();
  await expect(page.getByText("Pendaftaran sudah ditutup.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Pengajuan internal" })).toHaveCount(0);
});
test("M18.3 abaikan tujuan asing dan ID rusak", async ({ page }) => {
  await page.goto("/masuk?lowongan=https://example.org&redirect_url=https://example.org#privat");
  await page.getByText("Masuk sintetis").press("Enter");
  await expect(page).toHaveURL("/ruang-kerja");
});

test("M18.3 masuk ulang setelah beralih dari daftar", async ({ page }) => {
  await page.goto(`/daftar?lowongan=${id}&catatan=privat#extra`);
  await page.getByText("Sudah punya akun? Masuk").press("Enter");
  await expect(page).toHaveURL(`/masuk?lowongan=${id}`);
  await page.getByText("Masuk sintetis").press("Enter");
  await expect(page).toHaveURL(`/ruang-kerja?lowongan=${id}`);
});
