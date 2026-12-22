import { recruitmentBoard, recruitmentCommand } from "@mk/contracts/partner";
import { identifier } from "@mk/contracts/personal";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import postgres from "postgres";
import { database } from "./database";
import type { authenticate, Config } from "./session";

export function recruitmentRoutes(verify: typeof authenticate) {
  const app = new Hono<{ Bindings: Config }>();
  app.use("/recruitment", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });
  app.on(["GET", "POST"], "/recruitment", bodyLimit({ maxSize: 32000 }), async (c) => {
    const env = c.env ?? {};
    const fail = (code: string, status: 400 | 401 | 403 | 404 | 409 | 412 | 415 | 422 | 503) =>
      c.json({ error: { code } }, status);
    const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return fail("SESSION_REQUIRED", 401);
    const url = env.HYPERDRIVE ?? env.DATABASE_URL;
    const { APP_ORIGIN: origin, CLERK_ISSUER: issuer } = env;
    if (
      !url ||
      !origin ||
      !issuer?.startsWith("https://") ||
      env.AUTH_ENABLED !== "true" ||
      env.PARTNER_ENABLED !== "true" ||
      env.RECRUITMENT_ENABLED !== "true"
    )
      return fail("UNAVAILABLE", 503);
    if (c.req.header("Origin") && c.req.header("Origin") !== origin) return fail("FORBIDDEN", 403);
    const identity = await verify(token, issuer, origin).catch(() => null);
    if (!identity) return fail("INVALID_SESSION", 401);
    let payload: string | undefined;
    const key = c.req.header("Idempotency-Key") ?? "";
    if (c.req.method === "POST") {
      if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
        return fail("JSON_REQUIRED", 415);
      if (!identifier.safeParse(key).success) return fail("KEY_REQUIRED", 400);
      const parsed = recruitmentCommand.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return fail("INVALID_INPUT", 422);
      if (parsed.data.action === "review" && (!identity.mfa || env.CAMPUS_ENABLED !== "true"))
        return fail("REVIEW_FORBIDDEN", 403);
      payload = JSON.stringify(parsed.data);
    }
    const db = database(url);
    try {
      const response = await db.begin(async (tx) => {
        const [user] =
          await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
        if (!user?.id) throw Error("identity");
        await tx`select set_config('app.user_id',${user.id}::text,true),set_config('app.mfa',${String(identity.mfa === true)},true)`;
        if (payload) {
          const [row] =
            await tx`select mk.recruitment_write(${key}::uuid,${payload}::text::jsonb) as result`;
          if (!row?.result?.id) throw Error("receipt");
          return row.result;
        }
        const [row] = await tx`select mk.recruitment_board() as board`;
        return recruitmentBoard.parse(row?.board);
      });
      return c.json(response);
    } catch (e) {
      if (e instanceof postgres.PostgresError) {
        if (e.code === "42501") return fail("FORBIDDEN", 403);
        if (e.code === "P0002") return fail("NOT_FOUND", 404);
        if (e.code === "40001") return fail("STALE", 412);
        if (["23505", "23514"].includes(e.code)) return fail("CONFLICT", 409);
      }
      return fail("UNAVAILABLE", 503);
    } finally {
      await db.end({ timeout: 1 });
    }
  });
  return app;
}
