import { afterEach, expect, it, vi } from "vitest";
import worker, { positions } from "../apps/api/src/public";

const id = "00000000-0000-4000-8000-000000000001";
const origin = "https://site.example";
const target = "https://jobs.smartrecruiters.com/Grab/123456789";
const row = {
  uuid: id,
  id: "123456789",
  company: { identifier: "Grab", name: "Grab" },
  location: { country: "id", city: "Jakarta" },
  name: "Intern",
  typeOfEmployment: { id: "intern" },
  releasedDate: "2026-12-01T00:00:00Z",
  url: "https://untrusted.example",
};
const env = {
  ASSETS: { fetch: async () => new Response("index") },
  AI_LIMIT: { limit: async () => ({ success: true }) },
  KEENABLE_MODE: "public",
};
const request = (host = origin) =>
  new Request(`${origin}/api/v1/listings/${id}/summary`, {
    method: "POST",
    headers: { "X-Magangkuy-Action": "summary", Origin: host },
  });
afterEach(() => {
  vi.unstubAllGlobals();
});
it("limits catalog to validated Indonesian internship records", () => {
  const jobs = positions(
    "Grab",
    {
      content: [
        row,
        { ...row, id: "../a" },
        { ...row, location: { country: "sg" } },
        { ...row, typeOfEmployment: { id: "full_time" } },
      ],
    },
    "2026-12-21",
  );
  expect(jobs).toHaveLength(1);
  expect(jobs[0]?.live?.url).toBe(target);
  expect(jobs[0]?.verified).toBe(false);
});
it("blocks demo, private routes, foreign requests and missing credentials", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  for (const path of [
    "/mitra",
    "/relay",
    "/presentasi.html",
    "/masuk",
    "/api/v1/me",
    "/ruang-kerja",
  ])
    expect((await worker.fetch(new Request(origin + path), env)).status).toBe(404);
  expect((await worker.fetch(request("https://foreign.example"), env)).status).toBe(403);
  expect((await worker.fetch(request(), { ...env, KEENABLE_MODE: "keyed" })).status).toBe(503);
  expect(
    (
      await worker.fetch(request(), {
        ...env,
        AI_LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
  ).toBe(429);
  expect(send).not.toHaveBeenCalled();
});
it("never serves examples on an upstream failure", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  expect((await worker.fetch(new Request(`${origin}/api/v1/listings`), env)).status).toBe(503);
});
it("only sends the official listing and a fixed prompt, refuses unsafe output", async () => {
  let content = "Kualifikasi: Excel";
  const send = vi.fn(async (url: string, _options: RequestInit) => {
    if (!url.includes("keenable.ai")) return Response.json({ content: [row] });
    return Response.json({ results: [{ url: target, content }] });
  });
  vi.stubGlobal("fetch", send);
  expect(await (await worker.fetch(request(), env)).json()).toEqual({ summary: content });
  const [url, init] = send.mock.calls.at(-1) ?? [];
  expect(url).toBe("https://api.keenable.ai/v1/fetch/public");
  expect(JSON.parse(String(init?.body))).toEqual({
    urls: [target],
    content: { prompt: expect.any(String) },
  });
  expect(init?.headers).not.toHaveProperty("X-API-Key");
  content = "<script>unsafe</script>";
  expect((await worker.fetch(request(), env)).status).toBe(503);
});

it("uses the last validated board during outages and respects withdrawals", async () => {
  const store = new Map<string, Response>();
  vi.stubGlobal("caches", {
    default: {
      put: async (key: string, value: Response) => {
        store.set(key, value);
      },
      match: async (key: string) => store.get(key)?.clone(),
    },
  });
  const request = new Request(`${origin}/api/v1/listings`);
  let rows = [row];
  const feed = async () => Response.json({ content: rows });
  vi.stubGlobal("fetch", feed);
  const read = async () =>
    ((await (await worker.fetch(request, env)).json()) as { items: unknown[] }).items;
  expect(await read()).toHaveLength(1);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  expect(await read()).toHaveLength(1);
  rows = [];
  vi.stubGlobal("fetch", feed);
  expect(await read()).toHaveLength(0);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  expect(await read()).toHaveLength(0);
});

it("limits discovery to recruiting boards and authenticates each sponsored task", async () => {
  const send = vi.fn(async (url: string, options: RequestInit) => {
    if (!url.includes("keenable.ai")) return Response.json({ content: [row] });
    expect(options.headers).toHaveProperty("X-API-Key", "test-only");
    const input = JSON.parse(String(options.body));
    if (url.endsWith("/search")) {
      expect(input.query).toContain("Indonesia");
      const title = "Magang";
      return Response.json({
        results: [
          target,
          "https://jobs.lever.co/x/1?q=tracker",
          "https://jobs.lever.co/x/1",
          "https://jobs.lever.co.attacker.invalid/a/b",
          "javascript:alert(1)",
          "https://me@jobs.lever.co/x/2",
        ].map((url) => ({ title, url })),
      });
    }
    expect(url).toBe("https://api.keenable.ai/v1/fetch");
    expect([target, "https://www.grab.com/id/about/"]).toContain(input.urls[0]);
    return Response.json({ results: [{ url: input.urls[0], content: "Sumber resmi" }] });
  });
  vi.stubGlobal("fetch", send);
  const active = { ...env, KEENABLE_MODE: "auto", KEENABLE_API_KEY: "test-only" };
  const run = (task: string) =>
    worker.fetch(new Request(request().url.replace("summary", task), request()), active);
  for (const task of ["summary", "company", "skills", "interview", "application", "check"]) {
    const res = await run(task);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("21600");
  }
  expect(await (await run("discover")).json()).toEqual({
    links: [{ title: "Magang", url: "https://jobs.lever.co/x/1" }],
  });
  send.mockClear();
  for (const task of ["constructor", "skills?input=private", "freeform"])
    expect((await run(task)).ok).toBe(false);
  expect((await worker.fetch(new Request(request(), { body: "private" }), active)).status).toBe(
    403,
  );
  expect((await worker.fetch(request(), { ...active, KEENABLE_MODE: "off" })).status).toBe(503);
  expect(send).not.toHaveBeenCalled();
});

it("only mounts Clerk for the matching live instance and primary origin", async () => {
  const key = "pk_live_" + btoa("clerk.magangkuy.xyz$");
  const page = (key: string, host = "magangkuy.xyz") =>
    worker.fetch(new Request("https://" + host + "/masuk-clerk"), {
      ...env,
      CLERK_PUBLISHABLE_KEY: key,
    });
  for (const invalid of [
    "",
    key.replace("_live_", "_test_"),
    "pk_live_" + btoa("another.example$"),
    "pk_live_!",
  ])
    expect((await page(invalid)).status).toBe(404);
  expect((await page(key, "magangkuy.luthfiagr.xyz")).status).toBe(404);
  expect((await page(key)).headers.get("Content-Security-Policy")).toContain(
    "https://clerk.magangkuy.xyz",
  );
});

it("isolates the development issuer and excludes local credentials on the pilot", async () => {
  const { default: pilot, pilotOrigin, pilotIssuer } = await import("../apps/api/src/clerk-pilot");
  const key = "pk_test_" + btoa("synthetic.clerk.accounts.dev$");
  expect(pilotIssuer(key)).toBe("https://synthetic.clerk.accounts.dev");
  for (const invalid of [
    "pk_test_" + btoa("other.example$"),
    "pk_test_" + btoa("a.clerk.accounts.dev.evil.example$"),
    key.replace("_test_", "_live_"),
  ])
    expect(pilotIssuer(invalid)).toBeNull();
  const bindings = {
    ASSETS: env.ASSETS,
    CLERK_TEST_KEY: key,
    ACCOUNT_LIMIT: env.AI_LIMIT,
    PILOT_DB: {
      prepare() {
        throw Error("unexpected DB access");
      },
      batch: async () => [],
    },
  };
  const get = (path: string, host = pilotOrigin) => pilot.fetch(new Request(host + path), bindings);
  expect((await get("/masuk-clerk", "https://magangkuy.xyz")).status).toBe(404);
  for (const path of ["email", "password", "digest", "google", "start", "pair"])
    expect((await get("/api/v1/account/" + path)).status).toBe(404);
  const response = await get("/masuk-clerk");
  expect(response.headers.get("Content-Security-Policy")).toContain(
    "https://synthetic.clerk.accounts.dev",
  );
  expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
  const options = await pilot.fetch(
    new Request(pilotOrigin + "/api/v1/account/options", {
      method: "POST",
      headers: {
        Origin: pilotOrigin,
        "X-Magangkuy-Action": "account",
        "Content-Type": "application/json",
      },
      body: "{}",
    }),
    bindings,
  );
  expect(await options.json()).toEqual({ clerk: key, google: false });
});

it("forwards only exact active student aliases, never an arbitrary or suspended destination", async () => {
  const { default: mail } = await import("../apps/api/src/student-mail");
  const forward = vi.fn(async () => {}),
    setReject = vi.fn();
  let destination: string | null = null;
  const db = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return this;
        },
        async first<T>() {
          expect(sql).toContain("active=1");
          return (destination ? { gmail: destination } : null) as T | null;
        },
        async run() {
          return { meta: { changes: 1 } };
        },
      };
    },
    batch: async () => [],
  };
  const email = (to: string) => mail.email({ forward, setReject, to }, { PERSONAL_DB: db });
  const local = "mk-0123456789abcdef",
    valid = local + "@mhs.magangkuy.xyz";
  await email(valid);
  destination = "private@example.invalid";
  await email(valid);
  destination = "synthetic@gmail.com";
  for (const to of [
    local + "@magangkuy.xyz",
    local + "@auth.magangkuy.xyz",
    local + "+extra@mhs.magangkuy.xyz",
    "admin@mhs.magangkuy.xyz",
    valid + ".example",
  ])
    await email(to);
  expect(setReject).toHaveBeenCalledTimes(7);
  expect(forward).not.toHaveBeenCalled();
  await email(valid.toUpperCase());
  expect(forward).toHaveBeenCalledWith(destination);
  expect(forward).toHaveBeenCalledTimes(1);
});
it("requires Cloudflare verification and creates only a literal rule for the allocated alias", async () => {
  const { provision } = await import("../apps/api/src/routing");
  const local = "mk-0123456789abcdef",
    email = "synthetic@gmail.com";
  const settings = {
    ROUTING_ACCOUNT_ID: "account",
    ROUTING_ZONE_ID: "zone",
    ROUTING_API_TOKEN: "test-only",
  };
  let recipients: object[] = [],
    rules: object[] = [];
  const api = vi.fn(async (url: string, init: RequestInit) => {
    const create = init.method === "POST";
    const body = create ? JSON.parse(String(init.body)) : null;
    expect(init.redirect).toBe("manual");
    if (url.includes("/addresses")) {
      if (create) recipients = [body];
      return Response.json({ success: true, result: create ? body : recipients });
    }
    if (create) {
      expect(body.matchers).toEqual([
        { field: "to", type: "literal", value: local + "@mhs.magangkuy.xyz" },
      ]);
      expect(body.actions).toEqual([{ type: "worker", value: ["magangkuy-student-mail"] }]);
      rules = [body];
    }
    return Response.json({ success: true, result: create ? body : rules });
  });
  vi.stubGlobal("fetch", api);
  expect(await provision({}, local, email)).toBe("admin");
  await expect(provision(settings, "*", email)).rejects.toThrow();
  expect(api).not.toHaveBeenCalled();
  expect(await provision(settings, local, email)).toBe("cloudflare");
  expect(await provision(settings, local, email)).toBe("cloudflare");
  expect(rules).toHaveLength(0);
  recipients = [{ email, verified: "2026-01-01" }];
  expect(await provision(settings, local, email)).toBe("active");
  expect(await provision(settings, local, email)).toBe("active");
  expect(
    api.mock.calls.filter(([url, init]) => url.includes("/rules") && init.method === "POST"),
  ).toHaveLength(1);
  rules = [{ ...rules[0], enabled: false }];
  await expect(provision(settings, local, email)).rejects.toThrow();
});

it("fails closed on missing destination permission and does not expose provider text", async () => {
  const api = vi.fn(async () =>
    Response.json(
      { success: false, errors: [{ code: 10000, message: "private context" }] },
      { status: 403 },
    ),
  );
  vi.stubGlobal("fetch", api);
  const { provision } = await import("../apps/api/src/routing");
  await expect(
    provision(
      { ROUTING_ACCOUNT_ID: "account", ROUTING_ZONE_ID: "zone", ROUTING_API_TOKEN: "test-only" },
      "mk-0123456789abcdef",
      "synthetic@gmail.com",
    ),
  ).rejects.toThrow(/^DESTINATION_READ_403_10000$/);
  expect(api).toHaveBeenCalledTimes(1);
});
