import { health, healthPath, profileInput } from "@mk/contracts";
import { monitor } from "@mk/contracts/monitor";
import { portalAccess } from "@mk/contracts/publishing";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { type CampusPort, campusRoutes } from "./campus";
import { catalog } from "./catalog";
import { type DocumentPort, documentRoutes } from "./documents";
import { type ImportBudget, importRoutes } from "./imports";
import { type PartnerPort, partnerRoutes } from "./partner";
import { personalRoutes } from "./personal";
import { profile } from "./profile";
import { publishingRoutes } from "./publishing";
import { apiSecurity } from "./security";
import { authenticate, type Config } from "./session";

const patch = profileInput.partial().refine((v) => Object.keys(v).length > 0);
export function createApp(
  verify = authenticate,
  lookup = profile,
  documents?: DocumentPort,
  budget?: ImportBudget,
  partners?: PartnerPort,
  campus?: CampusPort,
) {
  const app = new Hono<{ Bindings: Config }>();
  app.onError((_error, c) =>
    c.json({ error: { code: "INTERNAL_ERROR" } }, 500, { "Cache-Control": "no-store" }),
  );
  app.use("*", apiSecurity);
  app.use("*", async (c, next) => {
    await next();
    if (c.res.status < 500) return;
    const id = crypto.randomUUID().replaceAll("-", "");
    c.header("X-Request-Id", id);
    const reporting = monitor(c.env ?? {})?.("api_failure", id);
    if (reporting) {
      try {
        c.executionCtx.waitUntil(reporting);
      } catch {
        await reporting;
      }
    }
  });
  app.route("/api/v1/listings", catalog);
  app.get(healthPath, (c) =>
    c.json(health.parse({ status: "ok" }), 200, { "Cache-Control": "no-store" }),
  );
  app.use("/api/v1/me", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });
  app.use(
    "/api/v1/me",
    bodyLimit({ maxSize: 4096, onError: (c) => c.json({ error: { code: "TOO_LARGE" } }, 413) }),
  );
  app.on(["GET", "PATCH"], ["/api/v1/me", "/api/v1/me/access"], async (c) => {
    c.header("Cache-Control", "private, no-store");
    const access = c.req.path === "/api/v1/me/access";
    if (access && c.req.method !== "GET") return c.notFound();
    const fail = (code: string, status: 400 | 401 | 403 | 412 | 415 | 422 | 428 | 503) =>
      c.json({ error: { code } }, status);
    const config = c.env ?? {};
    const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return fail("SESSION_REQUIRED", 401);
    if (config.AUTH_ENABLED !== "true") return fail("AUTH_UNAVAILABLE", 503);
    const { CLERK_ISSUER: issuer, APP_ORIGIN: origin } = config;
    if (!issuer?.startsWith("https://") || !origin) return fail("AUTH_UNAVAILABLE", 503);
    let identity: import("./session").Identity;
    try {
      identity = await verify(token, issuer, origin);
    } catch {
      return fail("INVALID_SESSION", 401);
    }
    let change: import("./profile").Mutation | undefined;
    if (c.req.method === "PATCH") {
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return fail("FORBIDDEN", 403);
      if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
        return fail("JSON_REQUIRED", 415);
      const version = c.req.header("If-Match")?.match(/^"([1-9]\d{0,8})"$/)?.[1];
      if (!version) return fail("VERSION_REQUIRED", 428);
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return fail("INVALID_JSON", 400);
      }
      const result = patch.safeParse(body);
      if (!result.success) return fail("INVALID_PROFILE", 422);
      change = { version: Number(version), input: result.data };
    }
    const url = config.HYPERDRIVE?.connectionString ?? config.DATABASE_URL;
    if (!url) return fail("PROFILE_UNAVAILABLE", 503);
    try {
      const result = await lookup(url, identity, change);
      if (result === "denied") return fail("FORBIDDEN", 403);
      if (result === "conflict") return fail("VERSION_CONFLICT", 412);
      if (access)
        return c.json(
          portalAccess.parse({
            userId: result.data.id,
            role: identity.role ?? null,
            mfa: identity.mfa === true,
            memberships: result.data.memberships,
          }),
        );
      c.header("ETag", `"${result.version}"`);
      return c.json(result);
    } catch {
      return fail("PROFILE_UNAVAILABLE", 503);
    }
  });
  app.route("/api/v1", documentRoutes(verify, documents));
  app.route("/api/v1/imports", importRoutes(verify, budget));
  app.route("/api/v1", personalRoutes(verify, !!partners));
  app.route("/api/v1", partnerRoutes(verify, partners));
  app.route("/api/v1", campusRoutes(verify, campus));
  app.route("/api/v1", publishingRoutes(verify));
  app.notFound((c) => c.json({ error: { code: "NOT_FOUND" } }, 404));
  return app;
}
