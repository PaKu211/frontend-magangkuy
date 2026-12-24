import { Denied } from "@mk/contracts/partner";
import { identifier } from "@mk/contracts/personal";
import { publication } from "@mk/contracts/publishing";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { publishingStore } from "./publishing-store";
import { authenticate, type Config, type Identity } from "./session";

export function publishingRoutes(verify = authenticate, store = publishingStore) {
  const app = new Hono<{ Bindings: Config }>();
  app.use("*", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });
  app.use(
    "*",
    bodyLimit({ maxSize: 32768, onError: (c) => c.json({ error: { code: "TOO_LARGE" } }, 413) }),
  );
  app.on(
    ["GET", "POST"],
    ["/announcements", "/me/publishing", "/campuses/:campus/publications"],
    async (c) => {
      const fail = (status: 400 | 401 | 403 | 409 | 415 | 422 | 503, code: string) =>
        c.json({ error: { code } }, status);
      const publicRead = c.req.path.endsWith("/announcements") && c.req.method === "GET";
      const write = c.req.method === "POST" && c.req.path.endsWith("/publications");
      if (
        !publicRead &&
        !write &&
        !(c.req.method === "GET" && c.req.path.endsWith("/me/publishing"))
      )
        return c.notFound();
      const env = c.env ?? {};
      const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
      if (env.CAMPUS_ENABLED !== "true" || !url) return fail(503, "PUBLISHING_UNAVAILABLE");
      let identity: Identity | null = null;
      if (!publicRead) {
        const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
        if (!token) return fail(401, "SESSION_REQUIRED");
        if (
          env.AUTH_ENABLED !== "true" ||
          !env.CLERK_ISSUER?.startsWith("https://") ||
          !env.APP_ORIGIN
        )
          return fail(503, "AUTH_UNAVAILABLE");
        if (c.req.header("Origin") && c.req.header("Origin") !== env.APP_ORIGIN)
          return fail(403, "FORBIDDEN");
        try {
          identity = await verify(token, env.CLERK_ISSUER, env.APP_ORIGIN);
        } catch {
          return fail(401, "INVALID_SESSION");
        }
      }
      try {
        if (!write)
          return c.json(
            await store(url, identity, { type: publicRead ? "announcements" : "context" }),
          );
        if (identity?.role !== "campus_admin" || identity.mfa !== true)
          return fail(403, "ADMIN_MFA_REQUIRED");
        const campus = identifier.safeParse(c.req.param("campus"));
        const key = identifier.safeParse(c.req.header("Idempotency-Key"));
        if (!campus.success || !key.success) return fail(422, "INVALID_INPUT");
        if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
          return fail(415, "JSON_REQUIRED");
        let body: unknown;
        try {
          body = await c.req.json();
        } catch {
          return fail(400, "INVALID_JSON");
        }
        const input = publication.safeParse(body);
        if (
          !input.success ||
          (input.data.kind === "listing" && Date.parse(input.data.closesAt) <= Date.now())
        )
          return fail(422, "INVALID_INPUT");
        return c.json(
          await store(url, identity, {
            type: "publish",
            campus: campus.data,
            key: key.data,
            input: input.data,
          }),
          201,
        );
      } catch (error) {
        if (error instanceof Denied && [403, 409, 422].includes(error.status))
          return fail(
            error.status as 403 | 409 | 422,
            error.status === 409
              ? "CONFLICT"
              : error.status === 422
                ? "INVALID_INPUT"
                : "FORBIDDEN",
          );
        return fail(503, "PUBLISHING_UNAVAILABLE");
      }
    },
  );
  return app;
}
