import {
  type Actor,
  candidates,
  Denied,
  draftCreate,
  execute,
  operation,
  type Workspace,
} from "@mk/contracts/partner";
import { identifier } from "@mk/contracts/personal";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { portalRead, portalWrite } from "./portal-store";
import type { authenticate, Config, Identity } from "./session";

// Load authorization, job, pinned rows and database time under the same locks.
// Commit only the returned workspace. Roll back when the callback throws.
export type PartnerPort = {
  transaction<T>(
    identity: Identity,
    scope: { resource: string; id: string },
    run: (w: Workspace, a: Actor, now: number) => { workspace: Workspace; value: T },
  ): Promise<T>;
};
type Env = { Bindings: Config };
export function partnerRoutes(verify: typeof authenticate, port?: PartnerPort) {
  const app = new Hono<Env>();
  const limit = bodyLimit({
    maxSize: 32000,
    onError: (c) =>
      c.json({ error: { code: "TOO_LARGE" } }, 413, { "Cache-Control": "private, no-store" }),
  });
  function handle(
    action:
      | "drafts"
      | "assigned"
      | "create"
      | "edit"
      | "submit"
      | "apply"
      | "move"
      | "list"
      | "history",
  ) {
    return async (c: Context<Env>) => {
      c.header("Cache-Control", "private, no-store");
      const fail = (
        code: string,
        status: 400 | 401 | 403 | 404 | 409 | 412 | 415 | 422 | 428 | 503,
      ) => c.json({ error: { code } }, status);
      const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return fail("SESSION_REQUIRED", 401);
      const env = c.env ?? {};
      const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
      const { APP_ORIGIN: origin, CLERK_ISSUER: issuer } = env;
      if (
        (!port && !url) ||
        env.PARTNER_ENABLED !== "true" ||
        env.AUTH_ENABLED !== "true" ||
        !origin ||
        !issuer?.startsWith("https://")
      )
        return fail("PARTNER_UNAVAILABLE", 503);
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return fail("FORBIDDEN", 403);
      let identity: Identity;
      try {
        identity = await verify(token, issuer, origin);
      } catch {
        return fail("INVALID_SESSION", 401);
      }
      const id = c.req.param("id") ?? "";
      try {
        if (action === "drafts") {
          if (!url || env.INTERNAL_DEMO_ENABLED !== "true") return fail("PARTNER_UNAVAILABLE", 503);
          return c.json(await portalRead(url, identity, "drafts", ""));
        }
        if ((!port && action === "list") || action === "assigned") {
          if (!url || (action !== "assigned" && action !== "list"))
            return fail("PARTNER_UNAVAILABLE", 503);
          return c.json(
            await portalRead(url, identity, action === "list" ? "candidates" : "assigned", id),
          );
        }
        if (action === "list" || action === "history") {
          if (!port) return fail("PARTNER_UNAVAILABLE", 503);
          const items = await port.transaction(
            identity,
            { resource: action, id },
            (workspace, a) => {
              if (action === "list")
                return { workspace, value: candidates(workspace, a, id) as unknown[] };
              const row = workspace.submissions.find((s) => s.id === id && s.owner === a.id);
              if (
                !row ||
                a.role !== "student" ||
                !workspace.positions.some(
                  (p) =>
                    p.id === row.listing &&
                    workspace.orgs.some((o) => o.id === p.org && o.campus === a.campus),
                )
              )
                throw new Denied("Missing", 404);
              return {
                workspace,
                value: row.history.map(({ at, stage, by }) => ({ at, stage, by })),
              };
            },
          );
          return c.json({ items });
        }
        if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
          return fail("JSON_REQUIRED", 415);
        let body: unknown;
        try {
          body = await c.req.json();
        } catch {
          return fail("INVALID_JSON", 400);
        }
        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          ["type", "id", "version", "key"].some((k) => Object.hasOwn(body, k))
        )
          return fail("INVALID_INPUT", 422);
        const key = c.req.header("Idempotency-Key");
        const version = Number(c.req.header("If-Match")?.match(/^"([1-9]\d{0,8})"$/)?.[1]);
        if (action !== "create" && !version) return fail("VERSION_REQUIRED", 428);
        if (action !== "edit" && !key) return fail("KEY_REQUIRED", 400);
        if (!port && action === "create") {
          if (!url || env.INTERNAL_DEMO_ENABLED !== "true") return fail("PARTNER_UNAVAILABLE", 503);
          const input = draftCreate.safeParse(body);
          const parsedKey = identifier.safeParse(key);
          if (!input.success || !parsedKey.success) return fail("INVALID_INPUT", 422);
          const result = await portalWrite(url, identity, {
            type: "create",
            key: parsedKey.data,
            ...input.data,
          });
          if (!("version" in result)) throw Error("Missing draft version");
          c.header("ETag", `"${result.version}"`);
          return c.json(result, 201);
        }
        const result = operation.safeParse({
          ...body,
          type: action,
          ...(id ? { id } : {}),
          ...(action === "create" ? {} : { version }),
          ...(action === "edit" ? {} : { key }),
        });
        if (!result.success) return fail("INVALID_INPUT", 422);
        const op = result.data;
        if (!port) {
          if (
            !url ||
            (op.type !== "apply" &&
              op.type !== "move" &&
              op.type !== "edit" &&
              op.type !== "submit") ||
            env.INTERNAL_DEMO_ENABLED !== "true"
          )
            return fail("PARTNER_UNAVAILABLE", 503);
          const value = await portalWrite(url, identity, op);
          if (!("version" in value)) throw Error("Missing application version");
          c.header("ETag", `"${value.version}"`);
          return c.json(value, op.type === "apply" ? 201 : 200);
        }
        const scope = {
          resource: action,
          id: op.type === "create" ? op.org : op.type === "apply" ? op.listingId : op.id,
        };
        const value = await port.transaction(identity, scope, (workspace, a, now) => {
          const next = execute(workspace, a, op, now);
          return { workspace: next.workspace, value: { id: next.id, version: next.version } };
        });
        c.header("ETag", `"${value.version}"`);
        return c.json(value, action === "create" || action === "apply" ? 201 : 200);
      } catch (e) {
        if (e instanceof Denied)
          return fail(
            {
              403: "FORBIDDEN",
              404: "NOT_FOUND",
              409: "CONFLICT",
              412: "VERSION_CONFLICT",
              422: "INVALID_INPUT",
            }[e.status],
            e.status,
          );
        return fail("PARTNER_UNAVAILABLE", 503);
      }
    };
  }
  app.get("/partner/drafts", handle("drafts"));
  app.post("/partner/listings", limit, handle("create"));
  app.patch("/partner/listings/:id", limit, handle("edit"));
  app.post("/partner/listings/:id/submit", limit, handle("submit"));
  app.get("/partner/assigned", handle("assigned"));
  app.get("/partner/listings/:id/candidates", handle("list"));
  app.post("/applications/internal", limit, handle("apply"));
  // personalRoutes enforces the shared 32 KB limit before delegating.
  app.post(
    "/applications/:id/events",
    (c, next) => (c.req.raw.bodyUsed ? next() : limit(c, next)),
    handle("move"),
  );
  app.get("/applications/:id/events", handle("history"));
  return app;
}
