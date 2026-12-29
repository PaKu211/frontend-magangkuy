import { expect, test } from "@playwright/test";

test("A paid non-remote role supplied by UUID opens as the selected comparison", async ({
  page,
}) => {
  await page.goto("/relay?job=a0000000-0000-4000-8000-000000000001");
  await expect(
    page.getByRole("heading", { name: "Frontend Developer", exact: true }),
  ).toBeVisible();
  const evidence = JSON.parse((await page.locator("#relay-evidence").textContent()) ?? "{}");
  expect(evidence.selectedId).toBe("a0000000-0000-4000-8000-000000000001");
  expect(evidence.selected).toBe("Frontend Developer");
});

test("Relay defaults to Indonesian; English toggle and preference URL stay in sync", async ({
  page,
}) => {
  await page.goto("/relay");
  await expect(page.getByRole("heading", { name: "Magang mana yang cocok?" })).toBeVisible();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/lang=en/);
  await expect(page.getByRole("heading", { name: "Find an internship that fits." })).toBeVisible();
  await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
  await expect(page).not.toHaveURL(/lang=en/);
  await expect(page.getByRole("heading", { name: "Magang mana yang cocok?" })).toBeVisible();
});

test("Relay filters, search, comparison evidence and tracker confirmation work together", async ({
  page,
}) => {
  await page.goto("/relay");
  await expect(page.getByText(/1 website actions connected/)).toBeAttached();
  await expect(page.getByRole("heading", { name: "Product Designer", exact: true })).toBeVisible({
    timeout: 5000,
  });
  const evidence = page.locator("#relay-evidence");
  const initialEvidence = await evidence.textContent();
  expect(initialEvidence).not.toBeNull();
  const initial = JSON.parse(initialEvidence ?? "{}");
  expect(initial.selectedId).toBe("a0000000-0000-4000-8000-000000000002");
  expect(initial.selectedWeeks).toBe(12);
  expect(initial.selected).toBe("Product Designer");
  expect(initial.supervision).toBe("unknown");
  expect(
    initial.paidOptions.some((option: { id: string }) => option.id === initial.selectedId),
  ).toBe(true);

  await expect(page.getByText("Durasi memenuhi targetmu", { exact: true })).toBeVisible();
  await page.getByLabel("Batas minimum").selectOption("16");
  await expect(page.getByText("Kurang 4 minggu", { exact: true })).toBeVisible();
  await expect(page.getByText("Pembimbing belum dikonfirmasi", { exact: true })).toBeVisible();
  await page.getByLabel("Cari posisi").fill("Backend Developer");
  await expect(page.getByRole("heading", { name: "Backend Developer", exact: true })).toBeVisible();
  await expect(page.locator(".relayOption")).toHaveCount(1);
  expect(JSON.parse(await evidence.innerText()).paidOptions).toHaveLength(1);

  await page.getByRole("button", { name: "Catat persiapan" }).click();
  await page.getByRole("button", { name: "Batal", exact: true }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("mk:applications:v1"))).toBeNull();
  await page.getByRole("button", { name: "Catat persiapan" }).press("Enter");
  expect(await page.evaluate(() => sessionStorage.getItem("mk:applications:v1"))).toBeNull();
  await page.getByRole("button", { name: "Ya, catat di tab ini" }).click();
  await expect(page.getByRole("status")).toContainText("Persiapan tercatat.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: "Buka catatan lamaran" }).click();
  await expect(page.getByRole("heading", { name: "Backend Developer", exact: true })).toBeVisible();
});

test("Relay has useful empty and retryable network-error states", async ({ page }) => {
  await page.route(/\/api\/v1\/(relay\/)?listings\?/, (route) => route.abort());
  await page.goto("/relay?lang=en");
  await expect(page.getByRole("alert")).toContainText("sample catalog is unavailable");
  await page.unrouteAll({ behavior: "wait" });
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading", { name: "Find an internship that fits." })).toBeVisible();
  await page.getByLabel("Search internships").fill("no matching sample role");
  await expect(page.getByRole("status")).toContainText(
    "No roles match these filters. Broaden your search to explore.",
  );
});

test("Beranda labels the sample roles in Indonesian", async ({ page }) => {
  await page.goto("/beranda");
  const link = page.getByRole("link", { name: /Coba Relay.*lowongan contoh/i });
  await expect(link).toBeVisible();
  await link.press("Enter");
  await expect(page).toHaveURL(/\/relay$/);
  await expect(page.getByRole("heading", { name: "Magang mana yang cocok?" })).toBeVisible();
});

test("Share a comparison without leaking private inputs", async ({ page }) => {
  await page.goto("/relay?lang=en&weeks=99&extra=private#private");
  await expect(page.getByLabel("Minimum duration")).toHaveValue("12");
  await page.getByLabel("Minimum duration").selectOption("16");
  await page.getByLabel("Search internships").fill("designer");
  await page.locator(".fitSkills input").first().check();
  await page.getByText("Share comparison", { exact: true }).press("Enter");
  const field = page.getByLabel("Comparison link", { exact: true });
  const url = new URL(await field.inputValue());
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.getByRole("button", { name: "Copy link" }).press("Enter");
  await expect(page.getByText("Select the link and copy it manually.")).toBeVisible();
  expect(url.href).toBe(
    `${new URL(page.url()).origin}/relay?job=a0000000-0000-4000-8000-000000000002&weeks=16&lang=en`,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto(url.href);
  await expect(page.getByText("Short by 4 weeks", { exact: true })).toBeVisible();
  await expect(page.locator(".fitSkills input").first()).not.toBeChecked();
  await expect(page.getByLabel("Search internships")).toHaveValue("");
  await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
  await expect(page.getByText("Kurang 4 minggu", { exact: true })).toBeVisible();
});
