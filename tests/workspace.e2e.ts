import { expect, test } from "@playwright/test";

test("ruang kerja menjelaskan status akun dan tidak mengirim data privat saat flag mati", async ({
  page,
}) => {
  const privateRequests: string[] = [];
  page.on("request", (request) => {
    if (/\/api\/v1\/(applications|documents|me)(\/|\?|$)/.test(request.url()))
      privateRequests.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  const response = await page.goto("/ruang-kerja");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["content-security-policy"]).toContain("object-src 'none'");
  await expect(
    page.getByRole("heading", { name: "Satu ruang untuk perjalanan magangmu" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Akun mahasiswa belum dibuka" })).toBeVisible();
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
