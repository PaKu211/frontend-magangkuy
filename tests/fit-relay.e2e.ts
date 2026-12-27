import { expect, test } from "@playwright/test";

test("Filter by target and recover from zero matches without losing preparation", async ({
  page,
}) => {
  await page.goto("/relay?lang=en&weeks=16");
  const list = page.getByRole("list", { name: "Select a role" });
  await expect(list.getByRole("button", { name: /Product Designer/ })).toContainText(
    "4 weeks short",
  );
  await page.getByLabel("I have a work sample").check();
  const toggle = page.getByRole("checkbox", { name: "Only roles meeting my target" });
  await toggle.press("Space");
  await expect(list.getByRole("button", { name: /Product Designer/ })).toHaveCount(0);
  const data = JSON.parse(await page.locator("#relay-evidence").innerText());
  expect(data.paidOptions.every((x: { durationWeeks: number }) => x.durationWeeks >= 16)).toBe(
    true,
  );
  await expect(list.getByRole("button")).toHaveCount(data.paidOptions.length);
  const search = page.getByLabel("Search internships");
  await search.fill("Product Designer");
  await expect(page.locator("#relay-evidence")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset filters" }).press("Enter");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(toggle).not.toBeChecked();
  await expect(page.getByLabel("Minimum duration")).toHaveValue("16");
  await expect(page.getByLabel("I have a work sample")).toBeChecked();
  await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
  await expect(page.locator(".relayOption[aria-pressed=true]")).toContainText("Kurang 4 minggu");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Search by intent, prepare evidence privately and compare a second role", async ({ page }) => {
  await page.goto("/relay?lang=en");
  await expect(page.locator(".relayResultText")).toBeVisible();
  const input = page.getByLabel("Search internships");
  await input.fill("I want a remote internship with SQL");
  await expect(page.getByRole("heading", { name: "Data Engineer", exact: true })).toBeVisible({
    timeout: 3000,
  });
  await page.getByRole("checkbox", { name: "SQL", exact: true }).press("Space");
  await expect(page.getByText("1 of 3 skills selected")).toBeVisible();
  await expect(page.locator("#relay-evidence")).not.toContainText("SQL");
  await page.getByLabel("Minimum duration").selectOption("20");
  await expect(page.getByText("1 of 3 skills selected")).toBeVisible();
  await expect(page.getByLabel("Question for the recruiter")).toHaveValue(
    /Data Engineer.*20 weeks/,
  );
  await page.getByLabel("I have a work sample").check();
  await input.fill("cari magang remote untuk Figma");
  await expect(page.getByRole("heading", { name: "Product Designer", exact: true })).toBeVisible();
  await expect(page.getByLabel("I have a work sample")).not.toBeChecked();
  await input.fill("Data Analyst");
  await expect(page.getByRole("heading", { name: "Data Analyst", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "SQL", exact: true })).not.toBeChecked();
  await input.fill("no such internship");
  await expect(page.locator("#relay-evidence")).toHaveCount(0);
  await input.fill("SQL remote");
  await expect(page.getByLabel("I have a work sample")).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "SQL", exact: true })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
