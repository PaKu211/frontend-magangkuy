// Public synthetic demo. Session verification grants no access to personal records.

import { health, healthPath } from "@mk/contracts";
import { monitor } from "@mk/contracts/monitor";
import { Hono } from "hono";
import { catalog, createCatalog, jobs } from "./catalog";
import { asJob } from "./catalog-store";
import { apiSecurity } from "./security";
import { authenticate, type Config } from "./session";

type Bindings = Config & {
  SESSION_CHECK_ENABLED?: string;
  RELEASE?: { id: string };
  EVENT_LIMIT?: Config["API_LIMIT"];
  DEMO_SOURCE?: string;
  DEMO_CATALOG_URL?: string;
  DEMO_PUBLISHABLE_KEY?: string;
};
const demo = new Hono<{ Bindings: Bindings }>();
async function sendEvent(
  env: Bindings,
  kind: "catalog_failure" | "ui_exception" | "ui_rejection",
  id?: string,
) {
  if (env.SENTRY_ENVIRONMENT !== "staging") return;
  if (env.RELEASE && !(await env.EVENT_LIMIT?.limit({ key: "staging" }).catch(() => null))?.success)
    return;
  const release = env.RELEASE?.id.replaceAll("-", "") ?? env.SENTRY_RELEASE;
  if (release) await monitor({ ...env, SENTRY_RELEASE: release })?.(kind, id);
}
demo.use("*", apiSecurity);
demo.post("/api/v1/events/:kind", async (c) => {
  const kind = c.req.param("kind");
  if (
    !c.env?.RELEASE ||
    !c.env.EVENT_LIMIT ||
    !c.env.APP_ORIGIN ||
    c.env.SENTRY_ENVIRONMENT !== "staging" ||
    (kind !== "ui_exception" && kind !== "ui_rejection")
  )
    return c.notFound();
  if (
    c.req.header("Origin") !== c.env.APP_ORIGIN ||
    c.req.header("Sec-Fetch-Site") !== "same-origin" ||
    new URL(c.req.url).search
  )
    return c.body(null, 403);
  // Workers can represent a zero-byte POST as a readable stream, not null.
  const reader = c.req.raw.body?.getReader();
  if (reader && !(await reader.read().catch(() => null))?.done) {
    await reader.cancel().catch(() => undefined);
    return c.body(null, 403);
  }
  const event = sendEvent(c.env, kind);
  try {
    c.executionCtx.waitUntil(event);
  } catch {
    await event;
  }
  return c.body(null, 204);
});
demo.use("*", async (c, next) => {
  await next();
  if (c.res.status < 500) return;
  const id = crypto.randomUUID().replaceAll("-", "");
  c.header("X-Request-Id", id);
  if (c.env?.SENTRY_ENVIRONMENT !== "staging") return;
  const report = sendEvent(c.env, "catalog_failure", id);
  if (report) {
    try {
      c.executionCtx.waitUntil(report);
    } catch {
      await report;
    }
  }
});
demo.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
  if (!["GET", "HEAD"].includes(c.req.method))
    return c.json({ error: { code: "DEMO_READ_ONLY" } }, 405);
  if (c.req.url.length > 4096) return c.json({ error: { code: "QUERY_TOO_LONG" } }, 414);
  if (
    c.req.path !== healthPath &&
    c.env?.CATALOG_ENABLED !== "true" &&
    !(c.env?.DEMO_SOURCE === "fixture" && c.env?.CATALOG_ENABLED === "false")
  )
    return c.json({ error: { code: "CATALOG_UNAVAILABLE" } }, 503);
  await next();
});
demo.get("/api/v1/session", async (c) => {
  const { CLERK_ISSUER: issuer, APP_ORIGIN: origin, SESSION_CHECK_ENABLED: enabled } = c.env ?? {};
  if (
    enabled !== "true" ||
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.clerk\.accounts\.dev$/.test(issuer) ||
    !origin
  )
    return c.notFound();
  const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || (c.req.header("Origin") && c.req.header("Origin") !== origin))
    return c.body(null, 401);
  try {
    await authenticate(token, issuer, origin);
    return c.json({ verified: true });
  } catch {
    return c.body(null, 401);
  }
});
// A separate teaching snapshot: never fall back from a failed Supabase request.
demo.route("/api/v1/relay/listings", createCatalog(jobs));
demo.get(healthPath, (c) => c.json(health.parse({ status: "ok" })));
demo.on("GET", ["/api/v1/listings", "/api/v1/listings/:id"], async (c, next) => {
  if (c.env.DEMO_SOURCE !== "supabase_https") return next();
  const { DEMO_CATALOG_URL: origin, DEMO_PUBLISHABLE_KEY: key } = c.env;
  try {
    if (
      !origin ||
      !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) ||
      !key?.startsWith("sb_publishable_")
    )
      throw Error();
    const response = await fetch(`${origin}/rest/v1/rpc/magangkuy_demo_catalog`, {
      headers: { apikey: key },
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error();
    const rows = (await response.json()) as Parameters<typeof asJob>[0][];
    if (!Array.isArray(rows) || rows.length > 24) throw Error();
    const jobs = rows.map((r) =>
      asJob({
        ...r,
        publishedAt: new Date(r.publishedAt),
        closesAt: r.closesAt ? new Date(r.closesAt) : null,
      }),
    );
    const url = new URL(c.req.url);
    return createCatalog(jobs, true).request(
      (url.pathname.slice("/api/v1/listings".length) || "/") + url.search,
    );
  } catch {
    return c.json({ error: { code: "CATALOG_UNAVAILABLE" } }, 503);
  }
});
demo.route("/api/v1/listings", catalog);
demo.notFound((c) => c.json({ error: { code: "NOT_FOUND" } }, 404));
export default demo;
