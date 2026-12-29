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
