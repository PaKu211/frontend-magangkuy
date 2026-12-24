// Public synthetic demo. Private endpoints and account verifiers are not in this bundle.

import { health, healthPath } from "@mk/contracts";
import { monitor } from "@mk/contracts/monitor";
import { Hono } from "hono";
import { catalog, createCatalog } from "./catalog";
import { asJob } from "./catalog-store";
import { apiSecurity } from "./security";
import type { Config } from "./session";

const demo = new Hono<{
  Bindings: Config & {
    DEMO_SOURCE?: string;
    DEMO_CATALOG_URL?: string;
    DEMO_PUBLISHABLE_KEY?: string;
  };
}>();
demo.use("*", apiSecurity);
demo.use("*", async (c, next) => {
  await next();
  if (c.res.status < 500) return;
  const id = crypto.randomUUID().replaceAll("-", "");
  c.header("X-Request-Id", id);
  if (c.env?.SENTRY_ENVIRONMENT !== "staging") return;
  const report = monitor(c.env)?.("catalog_failure", id);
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
