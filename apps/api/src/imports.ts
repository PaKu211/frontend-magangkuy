import { extractListing } from "@mk/contracts/imports";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { authenticate, Config, Identity } from "./session";

// Reserve both counters atomically. The adapter never receives listing text.
export type ImportBudget = {
  globalDaily: number;
  reserve: (
    actor: Identity,
    day: string,
    perAccount: 5,
    global: number,
    signal: AbortSignal,
  ) => Promise<boolean>;
};
export function importRoutes(verify: typeof authenticate, budget?: ImportBudget) {
  const app = new Hono<{ Bindings: Config }>();
  app.use("*", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });
  app.post(
    "/preview",
    bodyLimit({ maxSize: 50000, onError: (c) => c.json({ error: { code: "TOO_LARGE" } }, 413) }),
    async (c) => {
      const fail = (code: string, status: 400 | 401 | 403 | 415 | 422 | 429 | 503) =>
        c.json({ error: { code } }, status);
      const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return fail("SESSION_REQUIRED", 401);
      const env = c.env ?? {};
      const { APP_ORIGIN: origin, CLERK_ISSUER: issuer } = env;
      if (
        env.AUTH_ENABLED !== "true" ||
        env.IMPORT_ENABLED !== "true" ||
        !origin ||
        !issuer?.startsWith("https://") ||
        !budget ||
        !Number.isSafeInteger(budget.globalDaily) ||
        budget.globalDaily < 1
      )
        return fail("IMPORT_UNAVAILABLE", 503);
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return fail("FORBIDDEN", 403);
      if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
        return fail("JSON_REQUIRED", 415);
      let actor: Identity;
      try {
        actor = await verify(token, issuer, origin);
      } catch {
        return fail("INVALID_SESSION", 401);
      }
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return fail("INVALID_JSON", 400);
      }
      if (
        !body ||
        typeof body !== "object" ||
        !("text" in body) ||
        typeof body.text !== "string" ||
        !("locale" in body) ||
        typeof body.locale !== "string" ||
        !["id-ID", "en-US"].includes(body.locale) ||
        Object.keys(body).length !== 2
      )
        return fail("INVALID_INPUT", 422);
      const raw = body.text;
      try {
        extractListing(raw);
      } catch {
        return fail("INVALID_INPUT", 422);
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const allowed = await Promise.race([
          budget.reserve(
            actor,
            new Date().toISOString().slice(0, 10),
            5,
            budget.globalDaily,
            controller.signal,
          ),
          new Promise<never>((_, reject) =>
            controller.signal.addEventListener("abort", () => reject(Error("timeout")), {
              once: true,
            }),
          ),
        ]);
        if (allowed === false) return fail("IMPORT_LIMIT", 429);
        if (allowed !== true) return fail("IMPORT_UNAVAILABLE", 503);
        return c.json(extractListing(raw, true));
      } catch {
        return fail("IMPORT_UNAVAILABLE", 503);
      } finally {
        clearTimeout(timeout);
      }
    },
  );
  return app;
}
