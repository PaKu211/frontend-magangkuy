import { expect, test } from "@playwright/test";

test("ruang kerja menjelaskan status akun dan tidak mengirim data privat saat flag mati", async ({
  page,
}) => {
  const privateRequests: string[] = [];
  page.on("request", (request) => {
    if (/\/api\/v1\/(applications|documents|me)(\/|\?|$)/.test(request.url()))
      privateRequests.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  await page.goto("/ruang-kerja");
  await expect(
    page.getByRole("heading", { name: "Satu ruang untuk perjalanan magangmu" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Akun mahasiswa belum dibuka" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Login lokal belum dikonfigurasi" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Masuk" })).toHaveCount(0);
  await expect(
    page.getByText(/Clerk, penyimpanan dokumen dan pengiriman lamaran belum aktif/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Ekspor data/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Hapus akun/ })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Coba ruang contoh" })).toHaveAttribute(
    "href",
    "/beranda",
  );
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
  expect(privateRequests).toEqual([]);
});

test("ruang kerja responsif dan dapat dijalankan dengan keyboard", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ruang-kerja");
    await expect(
      page.getByRole("heading", { name: "Satu ruang untuk perjalanan magangmu" }),
    ).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client + 1);
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toBeVisible();
  }
});
