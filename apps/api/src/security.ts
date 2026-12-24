import type { MiddlewareHandler } from "hono";

import type { Config } from "./session";

export const apiSecurity: MiddlewareHandler<{ Bindings: Config }> = async (c, next) => {
  const method = c.req.method;
  const write = !["GET", "HEAD", "OPTIONS"].includes(method);
  const limiter = c.env?.API_LIMIT;
  if (write && c.req.header("Sec-Fetch-Site") === "cross-site") {
    c.res = c.json({ error: { code: "FORBIDDEN" } }, 403);
  } else if (limiter && c.req.path !== "/api/v1/health") {
    // Only trust the edge header when running with a Workers binding, never X-Forwarded-For.
    const source = c.req.header("CF-Connecting-IP");
    const decision =
      source && source.length <= 45
        ? await limiter.limit({ key: `${write ? "write" : "read"}:${source}` }).catch(() => null)
        : null;
    if (!decision) c.res = c.json({ error: { code: "LIMIT_UNAVAILABLE" } }, 503);
    else if (!decision.success) {
      c.header("Retry-After", "60");
      c.res = c.json({ error: { code: "RATE_LIMITED" } }, 429);
    } else await next();
  } else {
    await next();
  }
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Cross-Origin-Resource-Policy", "same-origin");
  c.header(
    "Content-Security-Policy",
    "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "private, no-store");
};
