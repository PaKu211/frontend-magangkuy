import {
  action,
  type CampusAction,
  type CampusWorkspace,
  campusView,
  complaint,
  moderate,
  period,
  reportListing,
} from "@mk/contracts/campus";
import { type Actor, Denied } from "@mk/contracts/partner";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { assignRecruiter } from "./assignment-store";
import { portalRead, portalWrite } from "./portal-store";
import type { authenticate, Config, Identity } from "./session";

export type CampusPort = {
  transaction<T>(
    identity: Identity,
    scope: { resource: string; id: string; campus: string },
    run: (w: CampusWorkspace, a: Actor, now: number) => { workspace: CampusWorkspace; value: T },
  ): Promise<T>;
};
type Env = { Bindings: Config };
type Task = "reviews" | "staffing" | CampusAction["type"] | "queue" | "summary" | "report";
export function campusRoutes(verify: typeof authenticate, port?: CampusPort) {
  const app = new Hono<Env>();
  const limit = bodyLimit({
    maxSize: 4096,
    onError: (c) =>
      c.json({ error: { code: "TOO_LARGE" } }, 413, { "Cache-Control": "private, no-store" }),
  });
  function handle(task: Task) {
    return async (c: Context<Env>) => {
      c.header("Cache-Control", "private, no-store");
      const fail = (
        status: 400 | 401 | 403 | 404 | 409 | 412 | 415 | 422 | 428 | 503,
        code: string,
      ) => c.json({ error: { code } }, status);
      const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return fail(401, "SESSION_REQUIRED");
      const env = c.env ?? {};
      const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
      const { APP_ORIGIN: origin, CLERK_ISSUER: issuer } = env;
      if (
        (task === "staffing"
          ? !url
          : !port &&
            (!["assignment", "report", "resolve", "queue", "summary", "reviews", "review"].includes(
              task,
            ) ||
              !url)) ||
        env.AUTH_ENABLED !== "true" ||
        env.PARTNER_ENABLED !== "true" ||
        env.CAMPUS_ENABLED !== "true" ||
        !origin ||
        !issuer?.startsWith("https://")
      )
        return fail(503, "CAMPUS_UNAVAILABLE");
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return fail(403, "FORBIDDEN");
      let identity: Identity;
      try {
        identity = await verify(token, issuer, origin);
      } catch {
        return fail(401, "INVALID_SESSION");
      }
      const campus = c.req.param("campus") ?? "";
      let id = c.req.param("id") ?? "";
      if ((task === "staffing" || task === "reviews") && url) {
        try {
          if (task === "reviews" && env.INTERNAL_DEMO_ENABLED !== "true")
            return fail(503, "CAMPUS_UNAVAILABLE");
          return c.json(await portalRead(url, identity, task, campus));
        } catch (e) {
          return e instanceof Denied
            ? fail(e.status, e.status === 422 ? "INVALID_INPUT" : "FORBIDDEN")
            : fail(503, "CAMPUS_UNAVAILABLE");
        }
      }
      if (task === "reviews") return fail(503, "CAMPUS_UNAVAILABLE");
      let body: Record<string, unknown> = {};
      if (task !== "queue" && task !== "summary") {
        if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
          return fail(415, "JSON_REQUIRED");
        try {
          body = await c.req.json();
        } catch {
          return fail(400, "INVALID_JSON");
        }
        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          ["type", "id", "version"].some((k) => Object.hasOwn(body, k))
        )
          return fail(422, "INVALID_INPUT");
        if (task === "review") {
          if (typeof body.listingId !== "string") return fail(422, "INVALID_INPUT");
          id = body.listingId;
          delete body.listingId;
        }
        if (task !== "verify" && task !== "report") {
          const tag = c.req.header("If-Match");
          if (!tag) return fail(428, "VERSION_REQUIRED");
          if (!/^"[1-9]\d*"$/.test(tag)) return fail(422, "INVALID_VERSION");
          body.version = Number(tag.slice(1, -1));
        }
      }
      try {
        if (!port) {
          if (!url) return fail(503, "CAMPUS_UNAVAILABLE");
          if (task === "review") {
            if (env.INTERNAL_DEMO_ENABLED !== "true") return fail(503, "CAMPUS_UNAVAILABLE");
            const input = action.safeParse({ ...body, type: task, id });
            if (!input.success || input.data.type !== "review") return fail(422, "INVALID_INPUT");
            return c.json(await portalWrite(url, identity, { ...input.data, campus }));
          }
          if (task === "summary") {
            const q = period.safeParse(c.req.query());
            if (!q.success || Object.values(c.req.queries()).some((values) => values.length !== 1))
              return fail(422, "INVALID_INPUT");
            return c.json(await portalRead(url, identity, "summary", campus, q.data));
          }
          if (task === "queue") return c.json(await portalRead(url, identity, "queue", campus));
          if (task === "report") {
            const input = complaint.safeParse(body);
            if (!input.success) return fail(422, "INVALID_INPUT");
            return c.json(
              await portalWrite(url, identity, { type: "report", id, ...input.data }),
              201,
            );
          }
          if (task === "resolve") {
            const input = action.safeParse({ ...body, type: task, id });
            if (!input.success || input.data.type !== "resolve") return fail(422, "INVALID_INPUT");
            return c.json(await portalWrite(url, identity, input.data));
          }
          if (task !== "assignment") return fail(503, "CAMPUS_UNAVAILABLE");
          const input = action.safeParse({ ...body, type: task, id });
          if (!input.success || input.data.type !== "assignment") return fail(422, "INVALID_INPUT");
          return c.json(await assignRecruiter(url, identity, campus, input.data));
        }
        const value = await port.transaction<unknown>(
          identity,
          { resource: task, id, campus },
          (workspace, a, now) => {
            if (campus && a.campus !== campus) throw new Denied("Forbidden");
            if (task === "summary") {
              const q = period.safeParse(c.req.query());
              if (!q.success) throw new Denied("Invalid", 422);
              const { participantCount } = campusView(workspace, a, {
                from: Date.parse(q.data.from),
                until: Date.parse(q.data.to) + 86400000,
              });
              return { workspace, value: { participantCount } };
            }
            if (task === "queue") return { workspace, value: campusView(workspace, a) };
            if (task === "report") {
              const input = complaint.safeParse(body);
              if (!input.success) throw new Denied("Invalid", 422);
              const next = reportListing(workspace, a, id, input.data.category, input.data.details);
              return { workspace: next, value: { id: next.reports?.at(-1)?.id } };
            }
            const input = action.safeParse({ ...body, type: task, id });
            if (!input.success) throw new Denied("Invalid", 422);
            const next = moderate(workspace, a, input.data, now);
            return { workspace: next, value: { id, status: next.campusAudit?.at(-1)?.outcome } };
          },
        );
        return c.json(value, task === "report" ? 201 : 200);
      } catch (e) {
        if (e instanceof Denied)
          return fail(
            e.status,
            {
              403: "FORBIDDEN",
              404: "NOT_FOUND",
              409: "CONFLICT",
              412: "VERSION_CONFLICT",
              422: "INVALID_INPUT",
            }[e.status],
          );
        return fail(503, "CAMPUS_UNAVAILABLE");
      }
    };
  }
  app.post("/listings/:id/reports", limit, handle("report"));
  app.patch("/reports/:id", limit, handle("resolve"));
  app.get("/campuses/:campus/staffing", handle("staffing"));
  app.get("/campuses/:campus/queue", handle("queue"));
  app.get("/campuses/:campus/summary", handle("summary"));
  app.get("/campuses/:campus/reviews", handle("reviews"));
  app.post("/campuses/:campus/reviews", limit, handle("review"));
  app.patch("/campuses/:campus/listings/:id/assignments", limit, handle("assignment"));
  app.patch("/campuses/:campus/listings/:id", limit, handle("close"));
  app.patch("/campuses/:campus/partnerships/:id", limit, handle("verify"));
  app.patch("/campuses/:campus/memberships/:id", limit, handle("member"));
  return app;
}
