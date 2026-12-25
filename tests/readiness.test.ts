import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { privateFiles, supabase } from "../apps/api/src/private-storage";

const settings = {
  DOCUMENT_STORAGE: "supabase",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_STORAGE_SECRET: `sb_secret_${crypto.randomUUID()}`,
  SUPABASE_BUCKET: "demo",
};
const key = `private/${crypto.randomUUID()}`;
it("F12 Supabase private storage contract rejects overwrite, public buckets and oversized responses", async () => {
  let open = false,
    stored = false;
  const storage = supabase(settings, async (input, init) => {
    const req = new Request(input, init);
    expect(req.redirect).toBe("manual");
    expect(req.headers.get("apikey")).toBe(settings.SUPABASE_STORAGE_SECRET);
    const path = new URL(req.url).pathname;
    if (path.endsWith("/bucket/demo"))
      return Response.json({
        file_size_limit: 5242880,
        allowed_mime_types: ["application/pdf"],
        id: "demo",
        public: open,
      });
    if (req.method === "POST") {
      expect(path).toBe(`/storage/v1/object/demo/${key}`);
      expect(req.headers.get("x-upsert")).toBe("false");
      if (stored) return new Response(null, { status: 409 });
      stored = true;
      return Response.json({});
    }
    if (req.method === "DELETE") {
      expect(await req.json()).toEqual({ prefixes: [key] });
      stored = false;
      return Response.json([]);
    }
    expect(path).toBe(`/storage/v1/object/authenticated/demo/${key}`);
    return stored
      ? new Response("PDF", { headers: { "Content-Length": "3" } })
      : new Response(null, { status: 404 });
  });
  if (!storage) throw Error();
  expect(await storage.create(key, new Uint8Array(3))).toBe(true);
  expect(await storage.create(key, new Uint8Array(3))).toBe(false);
  expect((await storage.read(key, 3))?.size).toBe(3);
  await expect(storage.read(key, 2)).rejects.toThrow();
  await expect(storage.delete("../other")).rejects.toThrow();
  open = true;
  await expect(storage.read(key, 3)).rejects.toThrow();
  open = false;
  await storage.delete(key);
  expect(await storage.read(key, 3)).toBeNull();
  expect(
    privateFiles({ ...settings, SUPABASE_URL: "https://example.supabase.co.example.org" }),
  ).toBeUndefined();
});

import { createApp } from "../apps/api/src/app";
import { monitor } from "../packages/contracts/monitor";

it("only reports fixed codes, release, environment and opaque request ids", async () => {
  const config = {
    SENTRY_DSN: `https://${"a".repeat(32)}@o123.ingest.us.sentry.io/4`,
    SENTRY_ENVIRONMENT: "demo",
    SENTRY_RELEASE: "a123456",
    SENTRY_SAMPLE_RATE: "1",
  };
  expect(
    monitor({
      SENTRY_DSN: config.SENTRY_DSN,
      SENTRY_ENVIRONMENT: "demo",
      SENTRY_RELEASE: config.SENTRY_RELEASE,
    }),
  ).toBeUndefined();
  expect(monitor({ ...config, SENTRY_SAMPLE_RATE: "0" })).toBeUndefined();
  let body = "";
  const notify = monitor(config, async (input, init) => {
    body = String(init?.body);
    expect(String(input)).toBe("https://o123.ingest.us.sentry.io/api/4/envelope/");
    return new Response();
  });
  await notify?.("api_failure", "Bearer secret-student");
  expect(body).not.toContain("secret-student");
  expect(JSON.parse(body.split("\n")[2] ?? "")).toMatchObject({
    message: "api_failure",
    environment: "demo",
  });
  const r = await createApp().request("/api/v1/listings", {}, { CATALOG_ENABLED: "true" });
  expect(r.status).toBe(503);
  expect(r.headers.get("x-request-id")).toMatch(/^[a-f0-9]{32}$/);
});

import demo from "../apps/api/src/staging";

it("demo has only health and public catalog, even if account flags leak in", async () => {
  const env = { AUTH_ENABLED: "true", CATALOG_ENABLED: "true", CAMPUS_ENABLED: "true" };
  expect((await demo.request("/api/v1/health", {}, env)).status).toBe(200);
  expect((await demo.request("/api/v1/listings", {}, {})).status).toBe(503);
  expect((await demo.request("/api/v1/listings", {}, env)).status).toBe(503);
  expect((await demo.request("/api/v1/applications", {}, env)).status).toBe(404);
  expect((await demo.request("/api/v1/documents", { method: "POST" }, env)).status).toBe(405);
});

it("serves example jobs only in explicit fixture mode and keeps private routes closed", async () => {
  const env = JSON.parse(
    readFileSync(new URL("../wrangler.staging.jsonc", import.meta.url), "utf8"),
  ).previews.vars;
  expect(env).toMatchObject({ DEMO_SOURCE: "fixture", CATALOG_ENABLED: "false" });
  const get = (path: string) => demo.request(`/api/v1/${path}`, {}, env);
  expect(await (await get("listings")).json()).toMatchObject({ total: 18, persistent: false });
  for (const path of ["documents", "me", "me/privacy-requests", "partner/drafts"])
    expect((await get(path)).status).toBe(404);
  expect((await demo.request("/api/v1/me", { method: "PATCH" }, env)).status).toBe(405);
  expect(
    (await demo.request("/api/v1/listings", {}, { ...env, CATALOG_ENABLED: "true" })).status,
  ).toBe(503);
});

it("does not acknowledge ambiguous removal or operate with relaxed bucket restrictions", async () => {
  let relaxed = true;
  const files = supabase(settings, async (input, init) => {
    if (String(input).endsWith("bucket/demo"))
      return Response.json({
        id: "demo",
        public: false,
        file_size_limit: 5242880,
        allowed_mime_types: relaxed ? null : ["application/pdf"],
      });
    return init?.method === "DELETE" ? Response.json([]) : new Response(null, { status: 200 });
  });
  await expect(files?.create(key, new Uint8Array(2))).rejects.toThrow();
  relaxed = false;
  await expect(files?.delete(key)).rejects.toThrow();
});
it("correlates a staging outage without forwarding request contents or mixing environments", async () => {
  const sent: string[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(String(init.body));
    return new Response(null, { status: 429 });
  });
  try {
    const probe = (environment: string) =>
      demo.request(
        "/api/v1/listings?q=private-query",
        { headers: { Authorization: "Bearer sensitive", "X-Request-Id": "unsafe" } },
        {
          SENTRY_ENVIRONMENT: environment,
          SENTRY_RELEASE: "a123456",
          SENTRY_SAMPLE_RATE: "1",
          SENTRY_DSN: `https://${"a".repeat(32)}@o123.ingest.us.sentry.io/4`,
        },
      );
    await probe("production");
    await probe("demo");
    const r = await probe("staging");
    expect(r.status).toBe(503);
    const id = r.headers.get("x-request-id");
    expect(id).toMatch(/^[a-f0-9]{32}$/);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toMatch(/sensitive|unsafe|private-query|replay|authorization/i);
    expect(JSON.parse(sent[0]?.split("\n")[2] ?? "")).toMatchObject({
      environment: "staging",
      message: "catalog_failure",
      tags: { request_id: id },
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

it("protects both Workers on errors and rejects cross-site writes before dispatch", async () => {
  const { default: main } = await import("../apps/api/src/index");
  for (const worker of [main, demo]) {
    const blocked = await worker.request("/api/v1/me", {
      method: "PATCH",
      headers: { "Sec-Fetch-Site": "cross-site" },
    });
    expect(blocked.status).toBe(403);
    for (const response of [
      blocked,
      await worker.request("/api/v1/health"),
      await worker.request("/api/v1/missing"),
    ]) {
      expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
  }
});

it("applies the edge limit before database work and never trusts forwarded IPs", async () => {
  const api = createApp();
  const limit = vi.fn(async (_input: { key: string }) => ({ success: false }));
  const env = { API_LIMIT: { limit } };
  const headers = { "CF-Connecting-IP": "192.0.2.1", "X-Forwarded-For": "192.0.2.2" };
  const path = "/api/v1/me";
  expect(
    (await api.request(path, { headers: { "X-Forwarded-For": "192.0.2.1" } }, env)).status,
  ).toBe(503);
  expect(limit).not.toHaveBeenCalled();
  const blocked = await api.request(path, { method: "PATCH", headers }, env);
  expect(blocked.status).toBe(429);
  expect(blocked.headers.get("Retry-After")).toBe("60");
  expect(limit).toHaveBeenCalledWith({ key: "write:192.0.2.1" });
  limit.mockRejectedValueOnce(Error("unavailable"));
  expect((await api.request(path, { headers }, env)).status).toBe(503);
  limit.mockResolvedValueOnce({ success: true });
  expect((await api.request(path, { headers }, env)).status).toBe(401);
  expect((await api.request("/api/v1/health", {}, env)).status).toBe(200);
});

it("staging verifies Clerk session evidence without granting access to private routes", async () => {
  const env = {
    SESSION_CHECK_ENABLED: "true",
    CLERK_ISSUER: "https://synthetic.clerk.accounts.dev",
    APP_ORIGIN: "https://demo.example.org",
    CATALOG_ENABLED: "true",
  };
  const url = "/api/v1/session";
  expect((await demo.request(url, {}, { ...env, SESSION_CHECK_ENABLED: "false" })).status).toBe(
    404,
  );
  for (const headers of [
    {},
    { Authorization: "Bearer invalid" },
    { Authorization: "Bearer invalid", Origin: "https://other.example.org" },
  ]) {
    const response = await demo.request(url, { headers }, env);
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
  expect((await demo.request("/api/v1/me", {}, env)).status).toBe(404);
});

it("limits UI telemetry and rejects request content, cross-origin input and unknown event names", async () => {
  const env = {
    RELEASE: { id: "a".repeat(32) },
    APP_ORIGIN: "https://demo.example.org",
    SENTRY_ENVIRONMENT: "staging",
    SENTRY_DSN: `https://${"b".repeat(32)}@o123.ingest.us.sentry.io/4`,
    SENTRY_SAMPLE_RATE: "1",
    EVENT_LIMIT: {
      limit: vi.fn().mockResolvedValueOnce({ success: true }).mockResolvedValue({ success: false }),
    },
  };
  const sent: string[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(String(init.body));
    return new Response(null, { status: 200 });
  });
  try {
    const send = (kind: string, body?: string, origin = env.APP_ORIGIN) =>
      demo.request(
        `/api/v1/events/${kind}`,
        {
          method: "POST",
          headers: {
            Origin: origin,
            "Sec-Fetch-Site": "same-origin",
            Authorization: "Bearer sensitive",
            Cookie: "secret=private",
          },
          ...(body !== undefined ? { body } : {}),
        },
        env,
      );
    expect((await send("unknown")).status).toBe(404);
    expect((await send("ui_exception?note=secret")).status).toBe(403);
    expect((await send("ui_exception", "private")).status).toBe(403);
    expect((await send("ui_exception", undefined, "https://other.example.org")).status).toBe(403);
    expect((await send("ui_exception", "")).status).toBe(204);
    expect((await send("ui_rejection")).status).toBe(204);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toMatch(/sensitive|secret|private|example.org/);
    expect(JSON.parse(sent[0]?.split("\n")[2] ?? "")).toMatchObject({
      message: "ui_exception",
      release: env.RELEASE.id,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
