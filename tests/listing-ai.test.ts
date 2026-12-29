import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import worker from "../apps/api/src/public";
import { sqliteStorage } from "./d1-fixture";

const id = "00000000-0000-4000-8000-000000000010";
const origin = "https://magangkuy.example";
const job = {
  uuid: id,
  id: "12345678",
  company: { identifier: "Grab", name: "Contoh" },
  location: { country: "id" },
  name: "Intern",
  typeOfEmployment: { id: "intern" },
  releasedDate: "2026-12-01T00:00:00Z",
  active: true,
  visibility: "PUBLIC",
  creator: { name: "private-creator" },
  applyUrl: "https://private.example",
};
const sections = {
  jobDescription: { text: "<p>Olah data harian</p> info@example.com https://private.example" },
  qualifications: { text: "SQL, Excel" },
  additionalInformation: { text: "Hubungi +62 812 3456 7890" },
  companyDescription: { text: "Platform transportasi" },
};
const config = {
  AI_PROVIDER: "openai-compatible",
  AI_BASE_URL: "https://first.example/v1/",
  AI_MODEL: "small",
  AI_API_KEY: "synthetic-provider",
  AI_DAILY_LIMIT: "20",
  KEENABLE_MODE: "keyed",
  KEENABLE_API_KEY: "synthetic-search",
  ASSETS: { fetch: async () => new Response("index") },
  AI_LIMIT: { limit: async () => ({ success: true }) },
};
type Env = Parameters<typeof worker.fetch>[1];
let db: DatabaseSync;
let env: Env;
let detail: unknown;
let answer: () => Response;
const calls: { url: string; init: RequestInit }[] = [];
const make = (task = "summary", opts: RequestInit = {}) =>
  new Request(`${origin}/api/v1/listings/${id}/${task}`, {
    method: "POST",
    headers: { Origin: origin, "X-Magangkuy-Action": "summary", Cookie: "private-cookie" },
    ...opts,
  });
const run = (overrides: Partial<Env> = {}, task = "summary") =>
  worker.fetch(make(task), { ...env, ...overrides });
const reply = (content: unknown, finish_reason = "stop") =>
  Response.json({ choices: [{ message: { content }, finish_reason }] });
const directory = "packages/db/personal-d1";
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const file of readdirSync(directory)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (file.startsWith("0007")) db.exec("INSERT INTO owners(id,created) VALUES('old-account',1)");
    db.exec(readFileSync(`${directory}/${file}`, "utf8"));
  }
  env = { ...config, PERSONAL_DB: sqliteStorage(db) };
  detail = { ...job, jobAd: { sections: structuredClone(sections) } };
  answer = () => reply("Mengolah data dengan SQL dan Excel.");
  calls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (url.startsWith("https://api.smartrecruiters.com/")) {
        if (url.endsWith("/Grab/postings/12345678")) return Response.json(detail);
        if (url.includes("/postings?")) return Response.json({ content: [job] });
        return new Response(null, { status: 404 });
      }
      calls.push({ url, init });
      return answer();
    }),
  );
});
afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
});

it("routes six tasks through either compatible endpoint with scoped public data", async () => {
  const tasks = ["summary", "skills", "interview", "application", "check", "company"];
  for (const provider of ["first", "second"]) {
    for (const task of tasks) {
      const response = await run(
        { AI_BASE_URL: `https://${provider}.example/v1`, AI_MODEL: `${provider}/model` },
        task,
      );
      expect(response.status).toBe(200);
      const payload = await response.json();
      expect(payload).toEqual({
        summary: "Mengolah data dengan SQL dan Excel.",
        ...(task === "company" ? { source: "https://jobs.smartrecruiters.com/Grab/12345678" } : {}),
      });
      const call = calls.at(-1);
      expect(call?.url).toBe(`https://${provider}.example/v1/chat/completions`);
      expect(call?.init).toMatchObject({
        redirect: "manual",
        credentials: "omit",
        headers: { Authorization: "Bearer synthetic-provider" },
      });
      const body = JSON.parse(String(call?.init.body));
      expect(body).toMatchObject({ model: `${provider}/model`, max_tokens: 400, stream: false });
      expect(body.messages.map((m: { role: string }) => m.role)).toEqual(["system", "user"]);
      expect(body.messages[1].content).toContain(
        task === "company" ? "Platform transportasi" : "SQL, Excel",
      );
      expect(JSON.stringify(call)).not.toMatch(/private-|synthetic-search|info@example|3456|<p>/);
    }
  }
  expect(calls).toHaveLength(12);
  expect(db.prepare("SELECT id FROM owners").get()?.id).toBe("old-account");
});
it("shares a hard daily cap across models, including failed calls, and resets on the next UTC date", async () => {
  answer = () => new Response(null, { status: 500 });
  const cap = { AI_DAILY_LIMIT: "1" };
  const responses = await Promise.all([run(cap), run({ ...cap, AI_MODEL: "other" })]);
  expect(responses.map((r) => r.status).sort()).toEqual([429, 503]);
  expect(calls).toHaveLength(1);
  expect(await (await run(cap)).json()).toEqual({ error: { code: "AI_DAILY_LIMIT" } });
  db.exec("UPDATE ai_daily_usage SET day='2000-01-01'");
  answer = () => reply("Excel");
  expect((await run(cap)).status).toBe(200);
  expect(calls).toHaveLength(2);
});
it("separates cache by endpoint, model, task and source without exposing keys", async () => {
  const cache = new Map<string, Response>();
  vi.stubGlobal("caches", {
    default: {
      match: async (key: string) => cache.get(key)?.clone(),
      put: async (key: string, value: Response) => {
        cache.set(key, value);
      },
    },
  });
  await run();
  await run();
  expect(calls).toHaveLength(1);
  await run({ AI_MODEL: "other" });
  await run({ AI_BASE_URL: "https://second.example/v1" });
  await run({}, "skills");
  detail = { ...job, jobAd: { sections: { jobDescription: { text: "Lowongan berubah" } } } };
  await run();
  expect(calls).toHaveLength(5);
  expect([...cache.keys()].join("")).not.toMatch(/synthetic|Lowongan/);
  expect((await run({ AI_PROVIDER: "off" })).status).toBe(503);
});
it("never sends a request for disabled, incomplete or malformed configurations", async () => {
  for (const invalid of [
    { AI_PROVIDER: "off" },
    { AI_PROVIDER: "unknown" },
    { AI_API_KEY: "" },
    { AI_MODEL: "" },
    { AI_BASE_URL: "http://model.example" },
    { AI_BASE_URL: "https://user@model.example" },
    { AI_BASE_URL: "https://model.example/?key=test" },
    { AI_DAILY_LIMIT: "0" },
    { AI_DAILY_LIMIT: "1001" },
  ]) {
    expect((await run(invalid)).status).toBe(503);
  }
  expect((await worker.fetch(make("summary", { body: "notes" }), env)).status).toBe(403);
  expect(
    (
      await worker.fetch(
        make("summary", {
          headers: { Origin: "https://other.example", "X-Magangkuy-Action": "summary" },
        }),
        env,
      )
    ).status,
  ).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
it("rejects withdrawn, mismatched and missing postings before reserving tokens", async () => {
  for (const overrides of [
    { active: false },
    { visibility: "INTERNAL" },
    { uuid: "different" },
    { id: "12345679" },
    { company: { identifier: "Other" } },
    { jobAd: null },
  ]) {
    detail = { ...job, jobAd: { sections }, ...overrides };
    expect((await run()).status).toBe(503);
  }
  expect(db.prepare("SELECT * FROM ai_daily_usage").all()).toHaveLength(0);
  expect(calls).toHaveLength(0);
});
it("fails closed on missing migration and rejects partial, invalid and unsafe replies", async () => {
  for (const bad of [
    () => Response.redirect("https://different.example", 307),
    () => reply("partial", "length"),
    () => reply(["text"]),
    () => reply("<html>"),
    () => reply("https://example.org"),
    () => reply("UNAVAILABLE"),
    () => {
      throw Error("timeout");
    },
  ]) {
    answer = bad;
    expect((await run()).status).toBe(503);
  }
  db.exec("DROP TABLE ai_daily_usage");
  expect((await run()).status).toBe(503);
  expect(calls).toHaveLength(7);
  expect(calls.every((c) => c.url.startsWith("https://first.example/"))).toBe(true);
});
it("keeps discovery on Keenable and never forwards the chat key to search", async () => {
  answer = () => Response.json({ results: [] });
  expect((await run({}, "discover")).status).toBe(200);
  expect(calls[0]?.url).toBe("https://api.keenable.ai/v1/search");
  expect(JSON.stringify(calls)).not.toContain("synthetic-provider");
  expect((await run({ KEENABLE_MODE: "off" }, "discover")).status).toBe(503);
  expect(calls).toHaveLength(1);
});

it("pins OpenRouter Free across all six tasks even with generic paid settings present", async () => {
  const free = { AI_PROVIDER: "openrouter-free", OPENROUTER_API_KEY: "synthetic-free" };
  for (const task of ["summary", "skills", "interview", "application", "check", "company"]) {
    expect((await run(free, task)).status).toBe(200);
    const call = calls.at(-1);
    expect(call?.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(call?.init.headers).toMatchObject({ Authorization: "Bearer synthetic-free" });
    const payload = JSON.parse(String(call?.init.body));
    expect(payload.model).toBe("openrouter/free");
    expect(payload.provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0 });
    expect(payload.models).toBeUndefined();
    expect(JSON.stringify(call)).not.toMatch(/synthetic-provider|synthetic-search/);
  }
  answer = () => new Response(null, { status: 429 });
  expect((await run(free)).status).toBe(503);
  expect(calls).toHaveLength(7);
  answer = () => Response.json({ results: [] });
  expect((await run(free, "discover")).status).toBe(200);
  expect(calls.at(-1)?.url).toBe("https://api.keenable.ai/v1/search");
  expect(JSON.stringify(calls.at(-1))).not.toContain("synthetic-free");
});

it("never borrows another key or exceeds the OpenRouter Free cap", async () => {
  const free = { AI_PROVIDER: "openrouter-free" };
  expect((await run(free)).status).toBe(503);
  const valid = { ...free, OPENROUTER_API_KEY: "synthetic-free" };
  expect((await run({ ...valid, AI_DAILY_LIMIT: "21" })).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
  db.exec("INSERT INTO ai_daily_usage VALUES (date('now'),20)");
  delete env.AI_DAILY_LIMIT;
  expect((await run(valid)).status).toBe(429);
  expect(calls).toHaveLength(0);
});
