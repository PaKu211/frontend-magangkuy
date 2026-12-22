import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import axe from "axe-core";
import { build } from "vite";

// Only the isolated test entry provides a synthetic token. No application build imports it.
let script = "",
  css = "";
test.beforeAll(async () => {
  const entry = resolve("apps/web/src/recruitment.tsx");
  const result = await build({
    configFile: false,
    root: resolve("apps/web"),
    logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    plugins: [
      {
        name: "portal-tests",
        resolveId(id) {
          if (id === entry) return id;
        },
        load(id) {
          if (id === entry)
            return `
 import {createRoot} from "react-dom/client";
 import "@mk/ui/tokens.css";
 import "./style.css";
 import Portal from "./portal";
 import {client} from "./secure-api";
 createRoot(document.getElementById("root")).render(<Portal api={client(async()=>"synthetic")}/>);
 `;
        },
      },
    ],
    build: { lib: { entry, formats: ["iife"], name: "PortalTest" }, write: false },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!output || !("output" in output)) throw Error("Missing portal bundle");
  for (const chunk of output.output) {
    if (chunk.type === "chunk") script = chunk.code;
    else if (chunk.fileName.endsWith(".css")) css = String(chunk.source);
  }
});
const id = () => crypto.randomUUID();
for (const role of ["student", "recruiter", "moderator"]) {
  test(`T20 ${role} uses an authenticated portal without simulation data`, async ({
    page,
  }, info) => {
    const companyId = id(),
      campusId = id(),
      position = id(),
      cv = id(),
      application = id(),
      person = id();
    const student = role === "student",
      company = role === "recruiter";
    const submissions: Record<string, unknown>[] = [];
    const job = {
      id: position,
      title: "Web Intern",
      company: "PT Uji",
      campus: "Kampus Uji",
      city: "Serpong",
      state: role === "moderator" ? "pending" : "published",
      description: "Frontend",
      requirements: "React",
      mode: "hybrid",
      weeks: 12,
      version: 3,
      closesAt: "2099-01-02T17:00:00Z",
      canReview: role === "moderator",
      canEdit: false,
      canApply: student,
      reason: null,
    };
    await page.route("**/api/v1/**", async (route) => {
      const r = route.request();
      expect(r.headers().authorization).toBe("Bearer synthetic");
      const path = new URL(r.url()).pathname.replace("/api/v1/", "");
      if (r.method() === "POST") {
        expect(r.headers()["idempotency-key"]).toBeTruthy();
        submissions.push(r.postDataJSON());
        await route.fulfill({ json: { id: application, version: 1 } });
        return;
      }
      const answer: Record<string, unknown> = {
        me: {
          data: {
            id: person,
            displayName: "Pengguna Uji",
            timezone: "Asia/Jakarta",
            memberships: [{ orgId: company ? companyId : campusId, role }],
          },
          version: 1,
        },
        recruitment: {
          partners: company
            ? [{ companyId, campusId, company: "PT Uji", campus: "Kampus Uji" }]
            : [],
          jobs: [job],
        },
        documents: {
          items: [
            { id: cv, kind: "cv", state: "ready", revision: 2, created: "2026-12-21T00:00:00Z" },
          ],
        },
        applications: {
          items: submissions.length
            ? [
                {
                  id: application,
                  title: job.title,
                  company: job.company,
                  status: "submitted",
                  version: 1,
                },
              ]
            : [],
        },
        "me/bookmarks": { items: [] },
        "partner/assigned": { items: [job] },
        [`partner/listings/${position}/candidates`]: {
          items: [
            { id: application, version: 1, name: "Kandidat Uji", stage: "submitted", files: [] },
          ],
        },
      };
      if (!answer[path]) throw Error(path);
      await route.fulfill({ json: answer[path] });
    });
    await page.route("**/portal-test", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html lang="id"><title>Magangkuy</title><div id="root"></div></html>',
      }),
    );
    await page.goto("/portal-test");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(page.getByText("Pengguna Uji")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.addScriptTag({ content: axe.source });
    expect(
      await page.evaluate(async () =>
        (
          await window.axe.run({
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          })
        ).violations.map((v) => [v.id, v.nodes[0]?.target]),
      ),
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath(`portal-${role}.png`), fullPage: true });
    if (student) {
      await button("Lamar").press("Enter");
      await button("Kirim lamaran").click();
      expect(submissions).toEqual([]);
      await page.getByRole("checkbox").check();
      await button("Kirim lamaran").click();
      await expect(page.getByText(/Lamaran terkirim/)).toBeVisible();
      expect(submissions[0]).toMatchObject({
        listingId: position,
        documentVersionIds: [cv],
        confirmed: true,
        consentVersion: "application-v1",
      });
    } else if (company) {
      await button("Buat lowongan").press("Enter");
      await page.getByLabel("Posisi", { exact: true }).fill("Developer");
      await page.getByLabel("Kota", { exact: true }).fill("Serpong");
      await page.getByLabel("Batas pendaftaran (WIB)").fill("2099-01-02");
      await page.getByLabel("Deskripsi", { exact: true }).fill("Tugas");
      await page.getByLabel("Persyaratan", { exact: true }).fill("React");
      await button("Kirim ke kampus").click();
      await expect(page.getByText("Lowongan dikirim untuk ditinjau kampus.")).toBeVisible();
      expect(submissions[0]).toMatchObject({ action: "send", companyId, campusId });
      await button("Kandidat").click();
      await button("Web Intern").click();
      await button("Wawancara").click();
      await button("Simpan").click();
      await expect(page.getByText(/Status diperbarui/)).toBeVisible();
      expect(submissions[1]).toEqual({ toStatus: "interview" });
    } else {
      await button("Tinjau lowongan").press("Enter");
      await page.locator('[name="decision"]').selectOption("published");
      await page.getByLabel("Alasan").fill("Sesuai");
      await button("Simpan").click();
      await expect(page.getByText("Keputusan kampus tersimpan.")).toBeVisible();
      expect(submissions[0]).toMatchObject({
        action: "review",
        id: position,
        version: 3,
        decision: "published",
      });
    }
  });
}
