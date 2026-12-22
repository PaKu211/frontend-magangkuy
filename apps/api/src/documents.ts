import { inspect, type Kind, kinds, limit, type Version } from "@mk/contracts/documents";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { checksum, configuredDocuments } from "./document-store";
import type { authenticate, Config, Identity } from "./session";

export type Stored = Version & {
  owner: string;
  documentId: string;
  objectKey: string;
  digest: string | null;
};
type Reservation = {
  owner: string;
  documentId: string | null;
  kind: Kind;
  bytes: number;
  key: string;
};
export type Grant = { owner: string; versionId: string; expires: number };
// A deployment must supply all bindings together.
// reserve must atomically allocate a revision, enforce ownership/idempotency
// and issue a write-once, size-bound URL to a private quarantine object.
export interface DocumentPort {
  owner(identity: Identity, source: string): Promise<string | null | { retryAfter: number }>;
  list(owner: string): Promise<Stored[]>;
  reserve(input: Reservation): Promise<{ version: Stored; uploadUrl: string } | null | "conflict">;
  shared?(
    application: string,
    id: string,
    audit: boolean,
  ): Promise<{ objectKey: string; digest: string; size: number } | null>;
  find(id: string): Promise<Stored | null>;
  loadImmutable(key: string, maxBytes: number): Promise<Uint8Array | null>;
  writeOnce?(v: Stored, bytes: Uint8Array): Promise<boolean>;
  retire?(id: string): Promise<"missing" | "removed" | "pinned">;
  scan(data: Uint8Array): Promise<boolean>;
  // Compare and set: only the original quarantine version may be finalized.
  finish(
    id: string,
    objectKey: string,
    state: "blocked" | "ready",
    digest: string,
  ): Promise<boolean>;
  issue(grant: Grant): Promise<string | null>;
  resolve(token: string): Promise<Grant | null>;
}
function dto(v: Stored) {
  const { id, documentId, kind, revision, size, state, created } = v;
  return { id, documentId, kind, revision, size, state, created };
}
export function documentRoutes(verify: typeof authenticate, port?: DocumentPort) {
  const app = new Hono<{ Bindings: Config; Variables: { owner: string; store: DocumentPort } }>();
  app.onError((_, c) =>
    c.json({ error: { code: "DOCUMENTS_UNAVAILABLE" } }, 503, {
      "Cache-Control": "private, no-store",
    }),
  );
  for (const prefix of [
    "candidate-cvs",
    "documents",
    "document-versions",
    "document-downloads",
    "document-uploads",
  ]) {
    app.use(`/${prefix}/*`, async (c, next) => {
      c.header("Cache-Control", "private, no-store");
      const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return c.json({ error: { code: "SESSION_REQUIRED" } }, 401);
      const config = c.env ?? {};
      const issuer = config.CLERK_ISSUER,
        origin = config.APP_ORIGIN;
      const store = port ?? configuredDocuments(config);
      if (!store || config.AUTH_ENABLED !== "true" || !issuer?.startsWith("https://") || !origin)
        return c.json({ error: { code: "DOCUMENTS_UNAVAILABLE" } }, 503);
      if (c.req.header("Origin") && c.req.header("Origin") !== origin)
        return c.json({ error: { code: "FORBIDDEN" } }, 403);
      let identity: Identity;
      try {
        identity = await verify(token, issuer, origin);
      } catch {
        return c.json({ error: { code: "INVALID_SESSION" } }, 401);
      }
      const owner = await store.owner(identity, c.req.header("CF-Connecting-IP") ?? "");
      if (owner && typeof owner === "object")
        return c.json({ error: { code: "RATE_LIMITED" } }, 429, {
          "Retry-After": String(owner.retryAfter),
        });
      if (!owner) return c.json({ error: { code: "FORBIDDEN" } }, 403);
      c.set("owner", owner);
      c.set("store", store);
      await next();
    });
    app.use(
      `/${prefix}/*`,
      bodyLimit({
        maxSize: prefix === "document-uploads" ? limit : 4096,
        onError: (c) => c.json({ error: { code: "TOO_LARGE" } }, 413),
      }),
    );
  }
  app.post("/candidate-cvs/:application/:id", async (c) => {
    const store = c.get("store");
    if (!store.shared || c.env?.RECRUITMENT_ENABLED !== "true" || c.env.PARTNER_ENABLED !== "true")
      return c.notFound();
    const { application, id } = c.req.param();
    const version = await store.shared(application, id, false);
    if (!version) return c.notFound();
    const bytes = await store.loadImmutable(version.objectKey, limit);
    if (!bytes || version.size !== bytes.length || version.digest !== (await checksum(bytes)))
      return c.notFound();
    const current = await store.shared(application, id, true);
    if (!current || current.objectKey !== version.objectKey || current.digest !== version.digest)
      return c.notFound();
    return c.body(new Uint8Array(bytes), 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=CV.pdf",
      "X-Content-Type-Options": "nosniff",
    });
  });
  app.get("/documents", async (c) => {
    const owner = c.get("owner");
    const rows = await c.get("store").list(owner);
    return c.json({
      items: rows.filter((r) => r.owner === owner && r.state !== "purged").map(dto),
      nextCursor: null,
    });
  });
  app.on("POST", ["/documents/uploads", "/documents/:doc/versions"], async (c) => {
    const key = c.req.header("Idempotency-Key");
    if (!key || !/^[-a-zA-Z0-9_]{16,100}$/.test(key))
      return c.json({ error: { code: "KEY_REQUIRED" } }, 400);
    if (c.req.header("Content-Type")?.split(";")[0] !== "application/json")
      return c.json({ error: { code: "JSON_REQUIRED" } }, 415);
    const b = await c.req.json().catch(() => null);
    if (
      !b ||
      typeof b.kind !== "string" ||
      !Object.hasOwn(kinds, b.kind) ||
      b.mediaType !== "application/pdf" ||
      !Number.isInteger(b.bytes) ||
      b.bytes <= 0 ||
      b.bytes > limit ||
      Object.keys(b).length !== 3
    )
      return c.json({ error: { code: "INVALID_DOCUMENT" } }, 422);
    const owner = c.get("owner"),
      documentId = c.req.param("doc") ?? null;
    const result = await c
      .get("store")
      .reserve({ owner, documentId, kind: b.kind, bytes: b.bytes, key });
    if (result === "conflict") return c.json({ error: { code: "CONFLICT" } }, 409);
    if (
      !result ||
      result.version.owner !== owner ||
      (documentId && result.version.documentId !== documentId) ||
      result.version.state !== "quarantine" ||
      !result.uploadUrl.startsWith("https://")
    )
      return c.notFound();
    return c.json({ version: dto(result.version), uploadUrl: result.uploadUrl }, 201);
  });
  app.put("/document-uploads/:id", async (c) => {
    const s = c.get("store");
    if (!s.writeOnce) return c.notFound();
    if (c.req.header("Content-Type")?.split(";")[0] !== "application/pdf")
      return c.json({ error: { code: "PDF_REQUIRED" } }, 415);
    const v = await s.find(c.req.param("id"));
    if (!v || v.owner !== c.get("owner")) return c.notFound();
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length !== v.size || bytes.length > limit)
      return c.json({ error: { code: "INVALID_SIZE" } }, 422);
    if (v.state !== "quarantine" || !(await s.writeOnce(v, bytes)))
      return c.json({ error: { code: "CONFLICT" } }, 409);
    return c.body(null, 204);
  });
  app.delete("/document-versions/:id", async (c) => {
    const result = await c.get("store").retire?.(c.req.param("id"));
    if (result === "pinned") return c.json({ error: { code: "VERSION_PINNED" } }, 409);
    return result === "removed" ? c.body(null, 204) : c.notFound();
  });
  app.post("/document-versions/:id/confirm", async (c) => {
    const s = c.get("store"),
      v = await s.find(c.req.param("id"));
    if (!v || v.owner !== c.get("owner") || v.state === "purged") return c.notFound();
    if (v.state !== "quarantine") return c.json(dto(v));
    const bytes = await s.loadImmutable(v.objectKey, limit);
    if (!bytes) return c.json({ error: { code: "UPLOAD_REQUIRED" } }, 409);
    const digest = await checksum(bytes);
    const checked = await inspect(v, bytes, (data) => s.scan(data));
    const state = checked.state === "ready" ? "ready" : "blocked";
    if (!(await s.finish(v.id, v.objectKey, state, digest)))
      return c.json({ error: { code: "CONFLICT" } }, 409);
    return c.json(dto({ ...v, state }));
  });
  app.post("/document-versions/:id/access", async (c) => {
    const s = c.get("store"),
      v = await s.find(c.req.param("id"));
    if (!v || v.owner !== c.get("owner") || v.state !== "ready") return c.notFound();
    const expires = Date.now() + 60000;
    const token = await s.issue({ owner: v.owner, versionId: v.id, expires });
    if (!token) return c.notFound();
    return c.json({
      url: `/api/v1/document-downloads/${encodeURIComponent(token)}`,
      expiresAt: new Date(expires).toISOString(),
    });
  });
  app.get("/document-downloads/:token", async (c) => {
    const s = c.get("store"),
      g = await s.resolve(c.req.param("token"));
    if (!g || g.owner !== c.get("owner") || !(Date.now() < g.expires)) return c.notFound();
    const v = await s.find(g.versionId);
    if (!v || v.owner !== g.owner || v.state !== "ready") return c.notFound();
    const bytes = await s.loadImmutable(v.objectKey, limit);
    if (
      !bytes ||
      bytes.length !== v.size ||
      v.digest !== (await checksum(bytes)) ||
      (await s.find(g.versionId))?.state !== "ready" ||
      Date.now() >= g.expires
    )
      return c.notFound();
    return c.body(new Uint8Array(bytes), 200, {
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${v.kind}-v${v.revision}.pdf"`,
    });
  });
  return app;
}
