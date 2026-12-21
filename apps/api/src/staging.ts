// Public synthetic demo. Private endpoints and account verifiers are not in this bundle.
import { health, healthPath } from "@mk/contracts";
import { Hono } from "hono";
import { catalog } from "./catalog";
import type { Config } from "./session";

const demo = new Hono<{ Bindings: Config & { DEMO_SOURCE?: string } }>();
demo.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("X-Content-Type-Options", "nosniff");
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
demo.route("/api/v1/listings", catalog);
demo.notFound((c) => c.json({ error: { code: "NOT_FOUND" } }, 404));
export default demo;
