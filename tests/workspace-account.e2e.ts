import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import axe from "axe-core";

test.skip(!process.env.MK_WORKSPACE_E2E, "Requires a local build with the workspace flag enabled.");

test("profil akun: simpan, konflik versi dan pergantian sesi", async ({ page }, testInfo) => {
  let profile = {
    data: {
      id: "00000000-0000-4000-8000-000000000001",
      displayName: "Mahasiswa Contoh",
      timezone: "Asia/Jakarta",
      memberships: [],
    },
    version: 1,
  };
  let mutations = 0;
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic-only";
  });
  await page.route("**/api/v1/me", async (route) => {
    if (route.request().method() === "PATCH") {
      mutations++;
      if (route.request().headers()["if-match"] !== `"${profile.version}"`) {
        await route.fulfill({ status: 412, json: { error: { code: "VERSION_CONFLICT" } } });
        return;
      }
      profile = {
        data: { ...profile.data, ...route.request().postDataJSON() },
        version: profile.version + 1,
      };
    }
    await route.fulfill({ json: profile });
  });
  await page.route("**/api/v1/applications?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/ruang-kerja");
  await expect(page.getByLabel("Nama tampilan")).toHaveValue("Mahasiswa Contoh");
  await expect(page.getByText(/Layanan dokumen belum tersedia/)).toBeVisible();
  await page.getByLabel("Nama tampilan").fill("Mahasiswa Baru");
  await page.getByRole("button", { name: "Simpan profil", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Profil tersimpan di akunmu." }),
  ).toBeVisible();
  profile = { ...profile, data: { ...profile.data, displayName: "Versi Sesi Lain" }, version: 3 };
  await page.getByLabel("Nama tampilan").fill("Isian Dipertahankan");
  await page.getByRole("button", { name: "Simpan profil", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profil berubah di sesi lain" })).toBeVisible();
  await expect(page.getByLabel("Nama tampilan")).toHaveValue("Isian Dipertahankan");
  await expect(page.getByText("Versi Sesi Lain", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simpan isian saya setelah ditinjau" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Profil berubah di sesi lain" }),
  ).not.toBeVisible();
  expect(mutations).toBe(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (
      await window.axe.run({
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
      })
    ).violations.map((issue) => ({
      rule: issue.id,
      targets: issue.nodes.map((node) => node.target),
    })),
  );
  expect(violations).toEqual([]);
  if (["390", "1440"].includes(testInfo.project.name)) {
    await mkdir(resolve("docs/screens"), { recursive: true });
    await page.screenshot({
      path: `docs/screens/profile-${testInfo.project.name}.png`,
      fullPage: true,
    });
  }
  await page.evaluate(() => {
    window.magangkuySession = async () => null;
    window.dispatchEvent(new Event("magangkuy:session-changed"));
  });
  await expect(page.getByLabel("Nama tampilan")).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "Sesi akun tidak tersedia" })).toBeVisible();
  await page.getByRole("button", { name: "Periksa sesi kembali" }).click();
  await expect(page.getByRole("heading", { name: "Sesi akun tidak tersedia" })).toBeVisible();
  expect(mutations).toBe(3);
});
