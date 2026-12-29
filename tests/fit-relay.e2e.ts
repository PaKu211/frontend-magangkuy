import { expect, test } from "@playwright/test";

test("A one-week role stays pinned when filtered out", async ({ page }) => {
  await page.route("**/api/v1/listings?*", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    for (const item of data.items) if (item.title === "Product Designer") item.durationWeeks = 1;
    await route.fulfill({ response, json: data });
  });
  await page.goto("/relay?lang=en&weeks=16");
  await page.getByRole("button", { name: "Pin for comparison" }).press("Enter");
  await page.getByLabel("Search internships").fill("remote SQL");
  const table = page.getByRole("table");
  await expect(table.getByRole("cell", { name: "1 week", exact: true })).toBeVisible({
    timeout: 1800,
  });
  await expect(table).toContainText("15 weeks short");
});

test("Pin a role across searches without sharing the pin", async ({ page }) => {
  await page.goto("/relay?lang=en&weeks=16");
  const evidence = page.locator("#relay-evidence");
  await expect(evidence).toBeAttached();
  const before = await evidence.textContent();
  await page.getByRole("button", { name: "Pin for comparison" }).press("Enter", { timeout: 3000 });
  expect(await evidence.textContent()).toBe(before);
  const search = page.getByLabel("Search internships");
  await search.fill("remote SQL");
  const table = page.getByRole("table", { name: "Compare two roles" });
  await expect(table.getByRole("columnheader")).toHaveText([
    "Role",
    "Product Designer",
    "Data Engineer",
  ]);
  await expect(table).toContainText("2,500,000");
  await expect(table).toContainText("2,800,000");
  await expect(table).toContainText("Not listed");
  await expect(table).toContainText("4 weeks short");
  await expect(table).toContainText("Meets target");
  await expect(evidence).not.toContainText("Product Designer");
  await page.getByLabel("Minimum duration").selectOption("20");
  await expect(table).toContainText("8 weeks short");
  await page.getByText("Share comparison", { exact: true }).press("Enter");
  const shared = await page.getByLabel("Comparison link", { exact: true }).inputValue();
  expect(shared).toBe(
    `${new URL(page.url()).origin}/relay?job=a0000000-0000-4000-8000-000000000009&weeks=20&lang=en`,
  );
  const recipient = await page.context().newPage();
  await recipient.goto(shared);
  await expect(
    recipient.getByRole("heading", { name: "Data Engineer", exact: true }),
  ).toBeVisible();
  await expect(recipient.getByRole("button", { name: "Pin for comparison" })).toBeVisible();
  await expect(recipient.getByRole("table")).toHaveCount(0);
  await recipient.close();
  await search.fill("nothing-matches");
  await expect(table).toHaveCount(0);
  await expect(evidence).toHaveCount(0);
  await search.fill("remote SQL");
  await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
  await expect(table.or(page.getByRole("table", { name: "Bandingkan dua posisi" }))).toContainText(
    "Kurang 8 minggu",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Lepas sematan" }).press("Enter");
  await expect(page.getByRole("table", { name: "Bandingkan dua posisi" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sematkan untuk dibandingkan" })).toBeFocused();
});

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
