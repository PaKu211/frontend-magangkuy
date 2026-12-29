import { expect, test } from "@playwright/test";
import axe from "axe-core";

test.skip(!process.env.MK_WORKSPACE_E2E, "Requires a local build with the workspace flag enabled.");

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/notifications", (route) =>
    route.fulfill({ json: { scheduled: [], notifications: [] } }),
  );
});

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
  await page.route("**/api/v1/me/dashboard", (route) =>
    route.fulfill({
      json: {
        counts: { bookmarks: 2, active: 1, submitted: 3 },
        zone: "Asia/Jakarta",
        todayDate: "2026-12-24",
        empty: false,
        overdue: [],
        today: [
          {
            id: profile.data.id,
            title: "Analis Uji",
            company: "Contoh",
            deadline: "2026-12-24",
            tracked: true,
          },
        ],
        upcoming: [],
        recent: [],
      },
    }),
  );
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
  await page.route("**/api/v1/me/bookmarks?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/applications?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/ruang-kerja");
  await expect(page.getByText("2 simpanan · 3 terkirim · 1 aktif")).toBeVisible();
  await expect(page.getByRole("region", { name: "Agenda akun" })).toContainText("Analis Uji");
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
    await page.screenshot({
      path: testInfo.outputPath("profile.png"),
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

test("simpanan akun terpisah dari tracker, tahap bertahan setelah muat ulang", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000011";
  const job = { id, title: "Analis", company: "Demo", skills: [] };
  const application = {
    id: "00000000-0000-4000-8000-000000000012",
    kind: "external",
    title: "Penguji",
    company: "Contoh",
    status: "preparing",
    version: 1,
  };
  let attempts = 0;
  let saved = false,
    created = false,
    fail = true;
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/listings?*", (route) =>
    route.fulfill({ json: { persistent: true, items: [job], nextCursor: null } }),
  );
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      json: { data: { id, displayName: "A", timezone: "UTC", memberships: [] }, version: 1 },
    }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/me/bookmarks?*", (route) =>
    route.fulfill({ json: { items: saved ? [job] : [], nextCursor: null } }),
  );
  await page.route("**/api/v1/me/dashboard", (route) =>
    route.fulfill({
      json: {
        counts: { bookmarks: Number(saved), active: 0, submitted: 0 },
        zone: "Asia/Jakarta",
        todayDate: "2026-12-24",
        empty: !saved,
        overdue: [],
        today: [],
        upcoming: [],
        recent: [],
      },
    }),
  );
  await page.route(`**/api/v1/me/bookmarks/${id}`, (route) => {
    attempts++;
    if (attempts === 3) return route.abort("failed");
    if (fail) {
      fail = false;
      return route.fulfill({ status: 503, json: {} });
    }
    saved = route.request().method() === "PUT";
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/v1/applications?*", (route) =>
    route.fulfill({ json: { items: created ? [application] : [], nextCursor: null } }),
  );
  let retryKey: string | undefined;
  await page.route("**/api/v1/applications/external", (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      title: application.title,
      company: application.company,
      status: "preparing",
    });
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    if (!retryKey) {
      retryKey = route.request().headers()["idempotency-key"];
      return route.fulfill({ status: 503, json: {} });
    }
    expect(route.request().headers()["idempotency-key"]).toBe(retryKey);
    created = true;
    return route.fulfill({ status: 201, json: { data: application, version: 1 } });
  });
  await page.route(`**/api/v1/applications/${application.id}/events`, (route) => {
    expect(route.request().headers()["if-match"]).toBe('"1"');
    expect(route.request().postDataJSON()).toEqual({ toStatus: "submitted" });
    application.status = "submitted";
    application.version++;
    return route.fulfill({ json: { data: application, version: 2 } });
  });
  await page.goto(`/ruang-kerja?lowongan=${id}&catatan=contoh#privat`);
  const save = page.getByRole("button", { name: "Simpan Analis ke akun" });
  await save.press("Enter");
  await expect(page.getByText(/Perubahan belum terkonfirmasi/)).toBeVisible();
  await expect(page.getByText(/Belum ada lowongan tersimpan di akun/)).toBeVisible();
  await expect(page.getByText(/^0 simpanan/)).toBeVisible();
  await save.evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(page.getByText(/^1 simpanan/)).toBeVisible();
  expect(attempts).toBe(2);
  expect(created).toBe(false);
  await page.reload();
  await expect(page.getByRole("button", { name: "Lepas dari akun" })).toHaveCount(1);
  await expect(page.getByText(/^1 simpanan/)).toBeVisible();
  await expect(page.getByText(/Belum ada lamaran di akun/)).toBeVisible();
  await page.getByLabel("Posisi", { exact: true }).fill(application.title);
  await page.getByLabel("Perusahaan", { exact: true }).fill(application.company);
  await page.getByRole("button", { name: "Catat di akun" }).press("Enter");
  await expect(page.getByText(/Perubahan belum terkonfirmasi/)).toBeVisible();
  await page.getByRole("button", { name: "Catat di akun" }).press("Enter");
  await page.getByLabel("Tahap baru untuk Penguji").selectOption("submitted");
  await page.getByRole("button", { name: "Catat tahap sekarang" }).press("Enter");
  await expect(page.getByText("Tahap diperbarui di akun.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Dilamar", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lepas dari akun" }).press("Enter");
  await expect(page.getByText(/Perubahan belum terkonfirmasi/)).toBeVisible();
  await expect(page.getByText(/^1 simpanan/)).toBeVisible();
  await page.getByRole("button", { name: "Lepas dari akun" }).press("Enter");
  await expect(save).toBeVisible();
  await expect(page.getByText(/^0 simpanan/)).toBeVisible();
  await expect(page.getByText("Dilamar", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("magangkuy:session-changed")));
  await expect(page.getByText("Penguji", { exact: true })).not.toBeVisible();
  const login = page.getByRole("link", { name: "Masuk ke akun" });
  await expect(login).toHaveAttribute("href", `/masuk?lowongan=${id}`);
  await login.press("Enter");
  await expect(page).toHaveURL(`${new URL(page.url()).origin}/masuk?lowongan=${id}`);
});

test("riwayat, catatan privat dan arsip tidak mengubah status resmi", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000043";
  const row = {
    id,
    title: "Analis",
    kind: "internal",
    company: "Contoh",
    status: "submitted",
    version: 1,
    archivedAt: null as string | null,
  };
  const notes: { id: string; version: number; body: string }[] = [];
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      json: {
        data: { id, displayName: "A", timezone: "Asia/Jakarta", memberships: [] },
        version: 1,
      },
    }),
  );
  await page.route("**/api/v1/me/bookmarks?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/applications?*", (route) => {
    const archived = new URL(route.request().url()).searchParams.get("archived") === "true";
    return route.fulfill({
      json: { items: archived === !!row.archivedAt ? [row] : [], nextCursor: null },
    });
  });
  await page.route(`**/api/v1/applications/${id}`, (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      expect(req.headers()["if-match"]).toBe(`"${row.version}"`);
      expect(req.postDataJSON()).toEqual({ archived: !row.archivedAt });
      row.archivedAt = row.archivedAt ? null : new Date().toISOString();
      row.version++;
    }
    return route.fulfill({ json: { data: { ...row, notes }, version: row.version } });
  });
  await page.route(`**/api/v1/applications/${id}/events`, (route) => {
    expect(route.request().method()).toBe("GET");
    return route.fulfill({
      json: {
        version: row.version,
        items: [
          { seq: 1, origin: "self", toStatus: "submitted", occurredAt: "2026-01-01T00:00:00.000Z" },
        ],
      },
    });
  });
  await page.route(`**/api/v1/applications/${id}/notes`, (route) => {
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    notes.push({ id, body: route.request().postDataJSON().body, version: 1 });
    row.version++;
    return route.fulfill({ status: 201, json: { data: { id }, version: 1 } });
  });
  await page.goto("/ruang-kerja");
  const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
  await press("Riwayat dan catatan · Analis");
  await expect(page.getByText(/Dilamar · Saya/)).toBeVisible();
  await expect(page.getByText("Catat tahap sekarang")).toHaveCount(0);
  await page.getByLabel("Tambah catatan pribadi").fill("Uji privat");
  await press("Simpan catatan");
  await expect(page.getByText("Uji privat", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await press("Arsipkan lamaran");
  await expect(page.getByText("Lamaran diarsipkan.")).toBeVisible();
  await press("Buka arsip");
  await press("Riwayat dan catatan · Analis");
  await expect(page.getByText("Uji privat", { exact: true })).toBeVisible();
  await press("Pulihkan lamaran");
  await expect(page.getByText("Lamaran dipulihkan.")).toBeVisible();
  await press("Kembali ke lamaran aktif");
  await expect(page.getByText("Dilamar", { exact: true })).toBeVisible();
  await press("Riwayat dan catatan · Analis");
  await expect(page.getByText("Uji privat", { exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("magangkuy:session-changed")));
  await expect(page.getByText("Uji privat", { exact: true })).toHaveCount(0);
});

test("PDF privat: karantina, pemblokiran dan versi baru", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000043";
  const bytes = Buffer.from("%PDF-1.7\nsynthetic\n%%EOF");
  const version = {
    id,
    documentId: id,
    kind: "cv",
    size: bytes.length,
    revision: 1,
    state: "quarantine",
  };
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      json: { data: { id, displayName: "A", timezone: "UTC", memberships: [] }, version: 1 },
    }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ json: { items: [] } }));
  await page.route("**/api/v1/documents/uploads", (route) =>
    route.fulfill({
      status: 201,
      json: {
        version,
        uploadUrl: `${new URL(route.request().url()).origin}/api/v1/document-uploads/${id}`,
      },
    }),
  );
  await page.route(`**/api/v1/document-uploads/${id}`, (route) => {
    expect(route.request().postDataBuffer()).toEqual(bytes);
    return route.fulfill({ status: 204 });
  });
  await page.route(`**/api/v1/document-versions/${id}/confirm`, (route) =>
    route.fulfill({ json: { ...version, state: "blocked" } }),
  );
  await page.goto("/ruang-kerja");
  await page
    .getByLabel(/PDF sintetis/)
    .setInputFiles({ name: "uji.pdf", mimeType: "application/pdf", buffer: bytes });
  await page.getByRole("button", { name: "Unggah dokumen privat" }).press("Enter");
  await expect(page.getByText("CV v1 · Diblokir")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unggah versi baru" })).toBeVisible();
  await page.route(`**/api/v1/documents/${id}/versions`, (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page
    .getByLabel(/PDF sintetis/)
    .setInputFiles({ name: "uji2.pdf", mimeType: "application/pdf", buffer: bytes });
  const retry = page.getByRole("button", { name: "Unggah versi baru" });
  await retry.press("Enter");
  await expect(page.getByText(/Status unggahan belum pasti/)).toBeVisible();
  await expect(retry).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("pengingat akun: jadwal WIB, ubah, batalkan dan tandai dibaca", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000071";
  const app = {
    id,
    title: "Penulis",
    kind: "external",
    company: "Demo",
    status: "preparing",
    version: 1,
  };
  let dueAt = "",
    readAt: string | null = null;
  await page.addInitScript(() => {
    window.magangkuySession = async () => "synthetic";
  });
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      json: { data: { id, displayName: "A", timezone: "UTC", memberships: [] }, version: 1 },
    }),
  );
  await page.route("**/api/v1/applications?*", (route) =>
    route.fulfill({ json: { items: [app], nextCursor: null } }),
  );
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/me/bookmarks?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/notifications", (route) =>
    route.fulfill({
      json: {
        scheduled: dueAt ? [{ id, kind: "test", dueAt, target: id }] : [],
        notifications: [
          { id, kind: "follow", target: id, createdAt: "2026-01-01T00:00:00Z", readAt },
        ],
      },
    }),
  );
  await page.route(`**/api/v1/notifications/${id}/read`, (route) => {
    expect(route.request().method()).toBe("PUT");
    readAt = new Date().toISOString();
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/v1/reminders**", (route) => {
    const req = route.request();
    if (req.method() === "DELETE") {
      dueAt = "";
      return route.fulfill({ status: 204 });
    }
    expect(req.method()).toBe(dueAt ? "PATCH" : "POST");
    expect(req.postDataJSON()).toMatchObject({
      kind: "test",
      applicationId: id,
      zone: "Asia/Jakarta",
      channel: "in_app",
    });
    dueAt = req.postDataJSON().dueAt;
    return route.fulfill({ json: { id } });
  });
  await page.goto("/ruang-kerja");
  const box = page.getByRole("region", { name: "Pengingat akun" });
  const press = (name: string) => box.getByRole("button", { name, exact: true }).press("Enter");
  await press("Tandai dibaca");
  await expect(box.getByText("Sudah dibaca")).toBeVisible();
  await box.getByLabel("Ingatkan saya tentang").selectOption(id);
  await box.getByLabel("Jenis pengingat").selectOption("test");
  await box.getByLabel("Waktu pengingat WIB").fill("2099-04-10T17:00");
  await press("Jadwalkan pengingat");
  await expect(box.getByText(/Tes · Penulis/)).toBeVisible();
  expect(dueAt).toBe("2099-04-10T17:00:00+07:00");
  await press("Ubah jadwal");
  await box.getByLabel("Waktu pengingat WIB").fill("2099-04-11T09:00");
  await press("Simpan jadwal baru");
  await expect(box.getByText(/09.00/)).toBeVisible();
  expect(dueAt).toBe("2099-04-11T09:00:00+07:00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await press("Batalkan pengingat");
  await expect(box.getByText(/Tes · Penulis/)).toHaveCount(0);
});

test("pilihan bertahan saat katalog gagal, simpanan pulih hanya di akun asal", async ({ page }) => {
  const id = "abcdefab-0000-4000-8000-000000000011";
  const job = { id, title: "Analis", company: "Demo", skills: [] };
  const accounts = {
    A: "00000000-0000-4000-8000-000000000001",
    B: "00000000-0000-4000-8000-000000000002",
  };
  let offline = true;
  const writes: string[] = [];
  await page.addInitScript(() => {
    window.magangkuySession = async () => null;
  });
  await page.route("**/api/v1/listings?*", (route) => {
    if (offline) return route.fulfill({ status: 503, json: {} });
    const refs = new URL(route.request().url()).searchParams.getAll("ref");
    return route.fulfill({
      json: { persistent: true, items: refs.includes(id) ? [job] : [], nextCursor: null },
    });
  });
  await page.route("**/api/v1/me", (route) => {
    const name = route.request().headers().authorization === "Bearer A" ? "A" : "B";
    return route.fulfill({
      json: {
        data: { id: accounts[name], displayName: name, timezone: "UTC", memberships: [] },
        version: 1,
      },
    });
  });
  await page.route("**/api/v1/documents", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/applications?*", (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route("**/api/v1/me/bookmarks?*", (route) =>
    route.fulfill({
      json: {
        items: writes.includes(route.request().headers().authorization ?? "") ? [job] : [],
        nextCursor: null,
      },
    }),
  );
  await page.route(`**/api/v1/me/bookmarks/${id}`, (route) => {
    expect(route.request().method()).toBe("PUT");
    writes.push(route.request().headers().authorization ?? "");
    return route.fulfill({ status: 204 });
  });
  async function resume(name: "A" | "B") {
    await page.evaluate((account) => {
      window.magangkuySession = async () => account;
      window.dispatchEvent(new Event("magangkuy:session-changed"));
    }, name);
    await page.getByRole("button", { name: "Periksa sesi kembali" }).press("Enter");
    await expect(page.getByLabel("Nama tampilan")).toHaveValue(name);
  }
  await page.goto(`/ruang-kerja?lowongan=${id.toUpperCase()}&catatan=contoh#privat`);
  await expect(page.getByRole("link", { name: "Masuk ke akun" })).toHaveAttribute(
    "href",
    `/masuk?lowongan=${id}`,
  );
  await resume("A");
  const retry = page.getByRole("button", { name: "Muat ulang lowongan" });
  await expect(retry).toBeVisible();
  offline = false;
  await retry.press("Enter");
  const save = page.getByRole("button", { name: "Simpan Analis ke akun" });
  const saved = page.getByRole("link", { name: "Analis · Demo" });
  await save.press("Enter");
  await expect(saved).toBeVisible();
  await resume("B");
  await expect(save).toBeVisible();
  await expect(saved).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Masuk ke akun" })).toBeVisible();
  await resume("A");
  await expect(saved).toHaveAttribute("href", `/lowongan/${id}`);
  await expect(save).toHaveCount(0);
  expect(writes).toEqual(["Bearer A"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
