import { chromium, expect } from "@playwright/test";

const origin = "http://localhost:8790";
const fixture = {
  persistent: true,
  items: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      title: "Intern",
      company: "Grab",
      city: "Jakarta",
      mode: "Onsite",
      field: "Marketing",
      skills: ["Marketing"],
      published: "2026-12-28T06:53:41.025Z",
      verified: false,
      deadline: null,
      durationWeeks: null,
      pay: null,
      task: "",
      benefits: "",
      requirement: "",
      logo: 0,
      live: {
        version: 1,
        asOf: "2026-12-29",
        closesAt: null,
        expired: false,
        channel: "redirect",
        url: "https://jobs.smartrecruiters.com/Grab/123456789",
        payType: "unknown",
        min: null,
        max: null,
        period: null,
      },
    },
  ],
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const contexts = [];
  const test = async (width) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    contexts.push(p);
    p.setDefaultTimeout(11000);
    p.on("pageerror", (e) => console.log("browser error", e.message));
    p.on("response", (r) => {
      if (r.url().includes("/account/")) console.log(width, r.url().split("/").pop(), r.status());
    });
    const c = await ctx.newCDPSession(p);
    await c.send("WebAuthn.enable");
    await c.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await p.route("**/api/v1/listings", (r) =>
      r.fulfill({ contentType: "application/json", body: JSON.stringify(fixture) }),
    );
    await p.goto(origin + "/jelajah");
    await p.locator(".jobCard").first().waitFor();
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    return p;
  };
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  const click = async (p, name) => button(p, name).press("Enter");
  const state = async (p) =>
    p.evaluate(
      async () =>
        await (
          await fetch("/api/v1/account/state", { headers: { "X-Magangkuy-Action": "account" } })
        ).json(),
    );
  const erase = async (p) => {
    const s = await state(p);
    if (s.id)
      expect(
        await p.evaluate(
          async (id) =>
            (
              await fetch("/api/v1/account/delete", {
                method: "POST",
                headers: { "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
                body: JSON.stringify({ id }),
              })
            ).status,
          s.id,
        ),
      ).toBe(200);
  };
  try {
    const a = await test(320);
    await expect(a.locator(".heroMedia img")).toBeVisible();
    const search = a.getByRole("searchbox");
    await search.fill("Intern");
    await a.locator(".quick button").nth(1).press("Enter");
    await a.locator(".quick button").first().press("Enter");
    expect(new URL(a.url()).searchParams.has("mode")).toBe(false);
    await expect(search).toHaveValue("Intern");
    await search.clear();
    await click(a, "Masuk");
    await a.locator("dialog summary").press("Enter");
    await click(a, "Buat akun dengan passkey");
    await button(a, "Akun").waitFor();
    await a.locator(".jobCard .save").first().press("Enter");
    await expect.poll(async () => (await state(a)).data.saved.length).toBe(1);
    await a.locator(".jobCard h3 a").first().press("Enter");
    await click(a, "Catat lamaran");
    await expect.poll(async () => (await state(a)).data.entries.length).toBe(1);
    await a.goto(origin + "/jelajah");
    await click(a, "Akun");
    await click(a, "Hubungkan perangkat");
    const code = await a.locator("dialog code").innerText();
    await a.keyboard.press("Escape");
    const b = await test(768);
    await click(b, "Masuk");
    await b.locator("dialog summary").press("Enter");
    await click(b, "Gunakan kode perangkat");
    await b.getByLabel("Kode sekali pakai").fill(code);
    await click(b, "Buat passkey perangkat ini");
    await button(b, "Akun").waitFor();
    const s = await state(b);
    expect(s.id).toBe((await state(a)).id);
    expect(s.data.saved.length).toBe(1);
    expect(s.data.entries.length).toBe(1);
    await expect(b.locator(".jobCard .save").first()).toHaveAttribute("aria-pressed", "true");
    await click(b, "Akun");
    await click(b, "Keluar");
    await button(b, "Masuk").waitFor();
    expect((await state(b)).id).toBe(null);
    await click(b, "Masuk");
    await b.locator("dialog summary").press("Enter");
    await click(b, "Masuk dengan passkey");
    await button(b, "Akun").waitFor();
    expect((await state(b)).id).toBe(s.id);
    const other = await test(1440);
    await click(other, "Masuk");
    await other.locator("dialog summary").press("Enter");
    await click(other, "Buat akun dengan passkey");
    await button(other, "Akun").waitFor();
    expect((await state(other)).data.saved).toEqual([]);
    const write = (p, trial) =>
      p.evaluate(
        async (trial) =>
          (
            await fetch("/api/v1/account/save", {
              method: "POST",
              headers: { "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
              body: JSON.stringify(trial),
            })
          ).status,
        trial,
      );
    const trial = { id: s.id, revision: s.revision, ...s.data };
    expect(await write(a, { ...trial, saved: ["invalid"] })).toBe(422);
    const replay = await other.evaluate(
      async (code) =>
        (
          await fetch("/api/v1/account/start", {
            method: "POST",
            headers: { "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
            body: JSON.stringify({ action: "link", code }),
          })
        ).status,
      code,
    );
    expect(replay).toBe(403);
    trial.entries[0].notes.push({
      id: crypto.randomUUID(),
      body: "Uji",
      updated: new Date().toISOString(),
    });
    trial.reminders.push({
      id: crypto.randomUUID(),
      target: "app:" + trial.entries[0].id,
      zone: "Asia/Jakarta",
      kind: "test",
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      firedAt: null,
      readAt: null,
    });
    expect(await write(other, trial)).toBe(401);
    expect(await write(b, trial)).toBe(200);
    expect(await write(a, trial)).toBe(409);
    expect((await state(a)).data.entries[0].notes[0].body).toBe("Uji");
    expect((await state(a)).data.reminders).toHaveLength(1);
    const username = "link" + crypto.randomUUID().slice(0, 8);
    const password = crypto.randomUUID();
    await click(a, "Akun");
    await a.locator("dialog summary").press("Enter");
    await a.locator("[name=username]").fill(username);
    await a.locator("[name=email]").fill(username + "@example.invalid");
    await a.locator("[name=password]").fill(password);
    await Promise.all([a.waitForEvent("load"), click(a, "Simpan cara masuk")]);
    await button(a, "Akun").waitFor();
    expect((await state(a)).username).toBe(username);
    await a.keyboard.press("Escape");
    const d = await test(390);
    await click(d, "Masuk");
    await d.locator("[name=login]").fill(username);
    await d.locator("[name=password]").fill(password);
    await d.locator(".passwordForm [type=submit]").click();
    await button(d, "Akun").waitFor();
    expect((await state(d)).id).toBe(s.id);
    expect((await state(d)).data.entries[0].notes[0].body).toBe("Uji");
    console.log("PASS");
  } finally {
    for (const p of contexts) await erase(p);
    await browser.close();
  }
})().catch((e) => {
  console.log(e.message.slice(0, 360));
  process.exitCode = 1;
});
