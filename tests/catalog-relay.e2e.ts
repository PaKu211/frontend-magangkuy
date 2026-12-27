import { expect, test } from "@playwright/test";

test("Keep mode and sort when clearing an empty search", async ({ page }) => {
  await page.goto("/jelajah?mode=Remote&sort=pay&q=zzzzzz");
  await page.getByRole("button", { name: "Hapus pencarian" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByLabel("Urutkan")).toHaveValue("pay", { timeout: 1500 });
  await expect(page.getByRole("button", { name: "Remote", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("link", { name: "Buka Relay" })).toHaveAttribute("href", "/relay");
});
