import { kinds } from "@mk/contracts/reminders";
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { parseBackupJson } from "../../web/src/backup";

interface Statement {
  bind(...args: (number | string | null)[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface PersonalBindings {
  PERSONAL_DB?: { prepare(sql: string): Statement; batch(queries: Statement[]): Promise<unknown> };
  ACCOUNT_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
}
const sessionCookie = "__Host-mk-session";
const flowCookie = "__Host-mk-flow";
const ttl = 604800;
const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const digest = async (value: string) =>
  btoa(
    String.fromCharCode(
      ...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
    ),
  );
const cookie = (name: string, value: string, age: number) =>
  `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
function reply(data: unknown, status = 200, set?: string) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (set) headers.append("Set-Cookie", set);
  return Response.json(data, { status, headers });
}
const deny = (status: number) => reply({ error: status }, status);
const validId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const time = (v: unknown) => typeof v === "string" && Number.isFinite(Date.parse(v));
function workspace(data: Record<string, unknown>) {
  const { saved, entries, reminders } = data;
  if (
    !Array.isArray(saved) ||
    saved.length > 500 ||
    !saved.every((id) => typeof id === "string" && validId.test(id)) ||
    !Array.isArray(entries) ||
    !Array.isArray(reminders) ||
    reminders.length > 500
  )
    return null;
  const parsed = parseBackupJson(JSON.stringify({ schema: 1, applications: entries }));
  if (
    entries.length &&
    (!parsed.ok ||
      parsed.skipped ||
      parsed.applications.some((row) => !/^(?:ext-)?[a-f0-9-]{36}$/.test(row.id)))
  )
    return null;
  const clean = [];
  for (const r of reminders) {
    if (
      !r ||
      typeof r.id !== "string" ||
      !validId.test(r.id) ||
      typeof r.target !== "string" ||
      !/^(app|job):(?:ext-)?[a-f0-9-]{36}$/.test(r.target) ||
      typeof r.kind !== "string" ||
      !Object.hasOwn(kinds, r.kind) ||
      r.zone !== "Asia/Jakarta" ||
      !time(r.dueAt) ||
      !(r.firedAt === null || time(r.firedAt)) ||
      !(r.readAt === null || time(r.readAt))
    )
      return null;
    const { id, target, kind, dueAt, zone, firedAt, readAt } = r;
    clean.push({ id, target, kind, dueAt, zone, firedAt, readAt });
  }
  return JSON.stringify({
    saved: [...new Set(saved)],
    entries: parsed.ok ? parsed.applications : [],
    reminders: clean,
  });
}

export async function accounts(req: Request, env: PersonalBindings) {
  const db = env.PERSONAL_DB;
  if (!db || !env.ACCOUNT_LIMIT) return deny(503);
  const url = new URL(req.url),
    host = url.hostname,
    route = url.pathname.slice("/api/v1/account/".length);
  const read = route === "state" && req.method === "GET";
  if (
    url.search ||
    req.headers.get("X-Magangkuy-Action") !== "account" ||
    (!read &&
      (req.method !== "POST" ||
        req.headers.get("Origin") !== url.origin ||
        req.headers.get("content-type") !== "application/json"))
  )
    return deny(403);
  const now = Math.floor(Date.now() / 1000);
  const get = (name: string) =>
    req.headers
      .get("cookie")
      ?.split(/;\s*/)
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? "";
  const query = (sql: string, ...args: (string | number | null)[]) => db.prepare(sql).bind(...args);
  if (read && !get(sessionCookie)) return reply({ id: null });
  const sid = await digest(get(sessionCookie));
  const bySession = "SELECT owner FROM sessions WHERE digest=? AND host=? AND expires>?";
  const scope = [sid, host, now];
  if (read) {
    const user = await query(
      `SELECT id,revision,payload FROM owners WHERE id=(${bySession})`,
      ...scope,
    ).first<{ id: string; revision: number; payload: string }>();
    return reply(
      user
        ? { id: user.id, revision: user.revision, data: JSON.parse(user.payload) }
        : { id: null },
    );
  }
  if (!["start", "finish", "save", "logout", "pair", "delete"].includes(route)) return deny(404);
  const bucket = route === "save" ? "save" : "access";
  if (
    !(
      await env.ACCOUNT_LIMIT.limit({
        key: `${bucket}:${req.headers.get("CF-Connecting-IP") ?? "local"}`,
      })
    ).success
  )
    return deny(429);
  const limit = route === "save" ? 1500000 : 32768;
  if (Number(req.headers.get("content-length")) > limit) return deny(413);
  const reader = req.body?.getReader();
  if (!reader) return deny(400);
  let raw = "",
    bytes = 0;
  const decoder = new TextDecoder();
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    bytes += chunk.value.length;
    if (bytes > limit) {
      await reader.cancel();
      return deny(413);
    }
    raw += decoder.decode(chunk.value, { stream: true });
  }
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw + decoder.decode());
    if (!input || Array.isArray(input) || typeof input !== "object") return deny(400);
  } catch {
    return deny(400);
  }
  if (route === "logout") {
    await query("DELETE FROM sessions WHERE digest=? AND host=?", sid, host).run();
    return reply({ ok: true }, 200, cookie(sessionCookie, "", 0));
  }
  if (route === "start") {
    const action = input.action;
    if (typeof action !== "string" || !["register", "login", "link"].includes(action))
      return deny(400);
    let subject = crypto.randomUUID() as string;
    if (action === "link") {
      if (typeof input.code !== "string" || !/^[0-9a-f]{48}$/.test(input.code)) return deny(403);
      const linked = await query(
        "DELETE FROM pairings WHERE digest=? AND expires>? RETURNING owner",
        await digest(input.code),
        now,
      ).first<{ owner: string }>();
      if (!linked) return deny(403);
      subject = linked.owner;
    }
    const options =
      action === "login"
        ? await generateAuthenticationOptions({ rpID: host, userVerification: "required" })
        : await generateRegistrationOptions({
            rpName: "Magangkuy",
            rpID: host,
            userName: `Magangkuy ${subject.slice(0, 8)}`,
            userID: new TextEncoder().encode(subject),
            authenticatorSelection: { residentKey: "required", userVerification: "required" },
            supportedAlgorithmIDs: [-7, -257],
          });
    const flow = token();
    await db.batch([
      query("DELETE FROM challenges WHERE expires<=?", now),
      query("DELETE FROM sessions WHERE expires<=?", now),
      query("DELETE FROM pairings WHERE expires<=?", now),
      query(
        "INSERT INTO challenges VALUES(?,?,?,?,?,?)",
        await digest(flow),
        options.challenge,
        host,
        action,
        subject,
        now + 180,
      ),
    ]);
    return reply(options, 200, cookie(flowCookie, flow, 180));
  }
  if (route === "finish") {
    const flow = await query(
      "DELETE FROM challenges WHERE digest=? AND host=? AND expires>? RETURNING action,subject,challenge",
      await digest(get(flowCookie)),
      host,
      now,
    ).first<{ action: string; subject: string; challenge: string }>();
    if (!flow) return deny(403);
    const expected = {
      expectedChallenge: flow.challenge,
      expectedOrigin: url.origin,
      expectedRPID: host,
      requireUserVerification: true,
    };
    let owner = flow.subject;
    const ops: Statement[] = [];
    if (flow.action === "login") {
      const response = input.response as AuthenticationResponseJSON;
      if (typeof response?.id !== "string") return deny(400);
      const stored = await query(
        "SELECT owner,public_key,counter FROM passkeys WHERE credential=? AND host=?",
        response.id,
        host,
      ).first<{ owner: string; public_key: string; counter: number }>();
      if (!stored) return deny(403);
      const auth = await verifyAuthenticationResponse({
        ...expected,
        response,
        credential: {
          id: response.id,
          counter: stored.counter,
          publicKey: Uint8Array.from(atob(stored.public_key), (c) => c.charCodeAt(0)),
        },
      }).catch(() => null);
      if (!auth?.verified) return deny(403);
      owner = stored.owner;
      ops.push(
        query(
          "UPDATE passkeys SET counter=max(counter,?) WHERE credential=? AND owner=?",
          auth.authenticationInfo.newCounter,
          response.id,
          owner,
        ),
      );
    } else {
      const registration = await verifyRegistrationResponse({
        ...expected,
        response: input.response as RegistrationResponseJSON,
      }).catch(() => null);
      if (!registration?.verified) return deny(403);
      const { credential } = registration.registrationInfo;
      if (flow.action === "register")
        ops.push(query("INSERT INTO owners(id,created) VALUES(?,?)", owner, now));
      ops.push(
        query(
          "INSERT INTO passkeys VALUES(?,?,?,?,?)",
          credential.id,
          owner,
          host,
          btoa(String.fromCharCode(...credential.publicKey)),
          credential.counter,
        ),
      );
    }
    const fresh = token();
    ops.push(
      query("DELETE FROM sessions WHERE digest=?", sid),
      query(
        "INSERT INTO sessions VALUES(?,?,?,?,?)",
        await digest(fresh),
        owner,
        host,
        now,
        now + ttl,
      ),
    );
    await db.batch(ops);
    return reply({ ok: true }, 200, cookie(sessionCookie, fresh, ttl));
  }
  const active = await query(
    "SELECT owner,issued FROM sessions WHERE digest=? AND host=? AND expires>?",
    ...scope,
  ).first<{ owner: string; issued: number }>();
  if (!active || input.id !== active.owner) return deny(401);
  if (route === "save") {
    if (!Number.isSafeInteger(input.revision) || typeof input.revision !== "number")
      return deny(400);
    const payload = workspace(input);
    if (!payload) return deny(422);
    const updated = await query(
      `UPDATE owners SET payload=?,revision=revision+1 WHERE id=? AND revision=? AND id=(${bySession}) RETURNING revision`,
      payload,
      active.owner,
      input.revision,
      ...scope,
    ).first();
    return updated ? reply(updated) : deny(409);
  }
  if (now - active.issued > 300) return deny(403);
  if (route === "delete") {
    await query(
      `DELETE FROM owners WHERE id=? AND id=(${bySession})`,
      active.owner,
      ...scope,
    ).run();
    return reply({ ok: true }, 200, cookie(sessionCookie, "", 0));
  }
  const code = token();
  await query(
    "INSERT OR REPLACE INTO pairings SELECT owner,?,? FROM sessions WHERE digest=? AND host=? AND expires>?",
    await digest(code),
    now + 300,
    ...scope,
  ).run();
  return reply({ code });
}
