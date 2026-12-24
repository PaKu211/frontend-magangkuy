import { reminderInput } from "@mk/contracts/account-reminders";
import {
  archiveInput,
  eventInput,
  externalInput,
  filters,
  identifier,
  noteInput,
  type PersonalOp,
  paging,
} from "@mk/contracts/personal";
import { privacyInput } from "@mk/contracts/privacy";
import { type Context, Hono, type Next } from "hono";
import { bodyLimit } from "hono/body-limit";
import { PersonalError, personalStore } from "./personal-store";
import type { authenticate, Config, Identity } from "./session";

type Env = { Bindings: Config };
export function personalRoutes(
  verify: typeof authenticate,
  allowPartnerFallback = false,
  store = personalStore,
) {
  const app = new Hono<Env>();
  const limit = bodyLimit({
    maxSize: 32000,
    onError: (c) =>
      c.json({ error: { code: "TOO_LARGE" } }, 413, { "Cache-Control": "private, no-store" }),
  });
  function handle(task: PersonalOp["type"]) {
    return async (c: Context<Env>, next: Next) => {
      const env = c.env ?? {};
      if ((task === "stage" || task === "history") && env.PERSONAL_ENABLED !== "true")
        return next();
      c.header("Cache-Control", "private, no-store");
      const fail = (
        code: string,
        status: 400 | 401 | 403 | 404 | 409 | 412 | 415 | 422 | 428 | 503,
      ) => c.json({ error: { code } }, status);
      const bad = () => fail("INVALID_INPUT", 422);
      const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return fail("SESSION_REQUIRED", 401);
      const { APP_ORIGIN: origin, CLERK_ISSUER: issuer } = env;
      const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
      if (
        !url ||
        !origin ||
        !issuer?.startsWith("https://") ||
        env.AUTH_ENABLED !== "true" ||
        env.PERSONAL_ENABLED !== "true"
      )
        return fail("PERSONAL_UNAVAILABLE", 503);
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return fail("FORBIDDEN", 403);
      let identity: Identity;
      try {
        identity = await verify(token, issuer, origin);
      } catch {
        return fail("INVALID_SESSION", 401);
      }
      const id = c.req.param("id") ?? "";
      if (
        ![
          "privacyRequest",
          "privacyList",
          "schedule",
          "inbox",
          "dashboard",
          "bookmarks",
          "list",
          "external",
        ].includes(task) &&
        !identifier.safeParse(id).success
      )
        return bad();
      const params = c.req.queries();
      if (
        Object.values(params).some((values) => values.length !== 1) ||
        (!["bookmarks", "list"].includes(task) && Object.keys(params).length)
      )
        return bad();
      const key = c.req.header("Idempotency-Key") ?? "";
      if (
        ["privacyRequest", "external", "note", "stage"].includes(task) &&
        !identifier.safeParse(key).success
      )
        return fail("KEY_REQUIRED", 400);
      const version = Number(c.req.header("If-Match")?.match(/^"([1-9]\d{0,8})"$/)?.[1]);
      if (["archive", "stage", "editNote", "deleteNote"].includes(task) && !version)
        return fail("VERSION_REQUIRED", 428);
      let body: unknown;
      if (
        [
          "privacyRequest",
          "schedule",
          "reschedule",
          "external",
          "note",
          "stage",
          "archive",
          "editNote",
        ].includes(task)
      ) {
        if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
          return fail("JSON_REQUIRED", 415);
        try {
          body = await c.req.json();
        } catch {
          return fail("INVALID_JSON", 400);
        }
      } else if (c.req.raw.body && (await c.req.text()).length) return bad();
      let op: PersonalOp;
      switch (task) {
        case "privacyRequest": {
          const input = privacyInput.safeParse(body);
          if (!input.success) return bad();
          op = { type: task, data: input.data, requestKey: key };
          break;
        }
        case "privacyList":
          op = { type: task };
          break;
        case "schedule":
        case "reschedule": {
          const input = reminderInput.safeParse(body);
          if (!input.success || Date.parse(input.data.dueAt) <= Date.now()) return bad();
          op =
            task === "schedule"
              ? { type: task, data: input.data }
              : { type: task, data: input.data, id };
          break;
        }
        case "inbox":
        case "dashboard":
          op = { type: task };
          break;
        case "bookmarks": {
          const page = paging.safeParse(c.req.query());
          if (!page.success) return bad();
          op = { type: task, page: page.data };
          break;
        }
        case "list": {
          const page = filters.safeParse(c.req.query());
          if (!page.success) return bad();
          op = { type: task, page: page.data };
          break;
        }
        case "external": {
          const input = externalInput.safeParse(body);
          if (!input.success) return bad();
          op = { type: task, key, data: input.data };
          break;
        }
        case "stage": {
          const input = eventInput.safeParse(body);
          if (!input.success) return bad();
          op = { type: task, key, id, version, data: input.data };
          break;
        }
        case "note":
        case "editNote": {
          const input = noteInput.safeParse(body);
          if (!input.success) return bad();
          op =
            task === "note"
              ? { type: task, id, key, body: input.data.body }
              : { type: task, id, version, body: input.data.body };
          break;
        }
        case "deleteNote":
          op = { type: task, id, version };
          break;
        case "archive": {
          const input = archiveInput.safeParse(body);
          if (!input.success) return bad();
          op = { type: task, id, version, archived: input.data.archived };
          break;
        }
        default:
          op = { type: task, id };
      }
      try {
        if ((task === "privacyRequest" || task === "privacyDownload") && !identity.reverified)
          return fail("REVERIFICATION_REQUIRED", 403);
        const result = await store(url, identity, op);
        if (result.file) {
          const { format, content } = result.file;
          c.header("Content-Disposition", `attachment; filename="magangkuy.${format}"`);
          c.header(
            "Content-Type",
            format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
          );
          return c.body(content);
        }
        if (result.version) c.header("ETag", `"${result.version}"`);
        if (result.location) c.header("Location", result.location);
        if (!result.body) return c.body(null, 204);
        return c.json(result.body, task === "privacyRequest" ? 202 : result.location ? 201 : 200);
      } catch (e) {
        if (e instanceof PersonalError) {
          if (
            e.status === 404 &&
            (allowPartnerFallback || env.INTERNAL_DEMO_ENABLED === "true") &&
            env.PARTNER_ENABLED === "true" &&
            (task === "stage" || task === "history")
          )
            return next();
          return fail(e.message, e.status);
        }
        return fail("PERSONAL_UNAVAILABLE", 503);
      }
    };
  }
  app.post("/me/privacy-requests", limit, handle("privacyRequest"));
  app.get("/me/privacy-requests", handle("privacyList"));
  app.get("/me/privacy-requests/:id", handle("privacyStatus"));
  app.post("/me/privacy-requests/:id/download", limit, handle("privacyDownload"));
  app.post("/reminders", limit, handle("schedule"));
  app.patch("/reminders/:id", limit, handle("reschedule"));
  app.delete("/reminders/:id", limit, handle("cancelReminder"));
  app.get("/notifications", handle("inbox"));
  app.put("/notifications/:id/read", limit, handle("markRead"));
  app.get("/me/dashboard", handle("dashboard"));
  app.get("/me/bookmarks", handle("bookmarks"));
  app.put("/me/bookmarks/:id", limit, handle("save"));
  app.delete("/me/bookmarks/:id", limit, handle("remove"));
  app.get("/applications", handle("list"));
  app.post("/applications/external", limit, handle("external"));
  app.get("/applications/:id", handle("detail"));
  app.patch("/applications/:id", limit, handle("archive"));
  app.get("/applications/:id/events", handle("history"));
  app.post("/applications/:id/events", limit, handle("stage"));
  app.post("/applications/:id/notes", limit, handle("note"));
  app.patch("/notes/:id", limit, handle("editNote"));
  app.delete("/notes/:id", limit, handle("deleteNote"));
  return app;
}
