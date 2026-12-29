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
import { deliver, type MailBindings, send, sendDigest } from "./account-email";
import { issuer as liveIssuer, publicClerk } from "./clerk-public";
import { aliasInfo, automated, provision, type RoutingEnv, RoutingError } from "./routing";
import { authenticate } from "./session";
import { derive, googleSubject, normalize, same, validNames } from "./signin";
import { domain, gmail } from "./student-mail";

interface Statement {
  bind(...args: (number | string | null)[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface PersonalBindings extends MailBindings, RoutingEnv {
  GOOGLE_CLIENT_ID?: string;
  CLERK_PUBLISHABLE_KEY?: string;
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

export async function accounts(
  req: Request,
  env: PersonalBindings,
  ctx?: { waitUntil(task: Promise<unknown>): void },
  pilot?: { issuer: string; key: string },
) {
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
      `SELECT id,revision,payload,EXISTS(SELECT 1 FROM verified_email WHERE owner=owners.id) AS verified,(SELECT username FROM passwords WHERE owner=owners.id) AS username FROM owners WHERE id=(${bySession})`,
      ...scope,
    ).first<{
      id: string;
      revision: number;
      username: string | null;
      verified: number;
      payload: string;
    }>();
    return reply(
      user
        ? {
            id: user.id,
            username: user.username,
            emailVerified: !!user.verified,
            revision: user.revision,
            data: JSON.parse(user.payload),
          }
        : { id: null },
    );
  }
  if (
    ![
      "password",
      "email",
      "digest",
      "alias",
      "clerk",
      "options",
      "google",
      "start",
      "finish",
      "save",
      "logout",
      "pair",
      "delete",
    ].includes(route)
  )
    return deny(404);
  const bucket = route === "save" || route === "options" ? route : "access";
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
  const enter = async (owner: string, ops: Statement[] = [], verifier?: string) => {
    const fresh = token();
    await db.batch([
      ...ops,
      query("DELETE FROM sessions WHERE digest=?", sid),
      query(
        "INSERT INTO sessions SELECT ?,?,?,?,? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM passwords WHERE owner=? AND verifier=?)",
        await digest(fresh),
        owner,
        host,
        now,
        now + ttl,
        verifier ?? null,
        owner,
        verifier ?? null,
      ),
    ]);
    return reply({ ok: true }, 200, cookie(sessionCookie, fresh, ttl));
  };
  if (route === "email") {
    const { action, password } = input;
    if (action === "request" || action === "forgot") {
      const purpose = action === "request" ? "verify" : "reset";
      const email = normalize(input.email);
      if (purpose === "reset" && !validNames("user", email)) return deny(422);
      async function issue() {
        const user =
          purpose === "verify"
            ? await query(
                `SELECT owner,email FROM passwords WHERE owner=(${bySession}) AND owner=? AND NOT EXISTS (SELECT 1 FROM verified_email WHERE owner=passwords.owner)`,
                ...scope,
                typeof input.id === "string" ? input.id : "",
              ).first<{ owner: string; email: string }>()
            : await query(
                "SELECT owner,email FROM passwords JOIN verified_email USING(owner) WHERE email=?",
                email,
              ).first<{ owner: string; email: string }>();
        if (!user) return false;
        const raw = token(),
          hash = await digest(raw);
        const saved = await query(
          "INSERT INTO email_links VALUES(?,?,?,?,?) ON CONFLICT(owner,purpose) DO UPDATE SET digest=excluded.digest,issued=excluded.issued,expires=excluded.expires WHERE email_links.issued<=? RETURNING owner",
          user.owner,
          purpose,
          hash,
          now,
          now + 900,
          now - 90,
        ).first();
        if (!saved) return true;
        try {
          await deliver(env, user.email, purpose, raw);
          return true;
        } catch {
          await query("DELETE FROM email_links WHERE digest=?", hash).run();
          return false;
        }
      }
      if (purpose === "verify") {
        if (!get(sessionCookie)) return deny(401);
        return (await issue()) ? reply({ ok: true }) : deny(503);
      }
      // Same response and scheduling for absent, unverified and eligible addresses.
      const task = issue().catch(() => false);
      if (ctx) ctx.waitUntil(task);
      else await task;
      return reply({ ok: true }, 202);
    }
    if (action !== "verify" && action !== "reset") return deny(400);
    if (
      typeof input.token !== "string" ||
      !/^[a-f0-9]{48}$/.test(input.token) ||
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 128
    )
      return deny(422);
    const hash = await digest(input.token);
    const valid = "SELECT owner FROM email_links WHERE digest=? AND purpose=? AND expires>?";
    const row = await query(
      `SELECT owner,salt,verifier FROM passwords WHERE owner=(${valid})`,
      hash,
      action,
      now,
    ).first<{ owner: string; salt: string; verifier: string }>();
    if (!row) return deny(403);
    if (action === "verify") {
      if (!same(await derive(password, row.salt), row.verifier)) return deny(403);
      const verified = await query(
        `INSERT INTO verified_email SELECT owner,? FROM passwords WHERE owner=(${valid}) AND verifier=? RETURNING owner`,
        now,
        hash,
        action,
        now,
        row.verifier,
      ).first();
      return verified ? reply({ ok: true }) : deny(403);
    }
    const salt = token();
    const updated = await query(
      `UPDATE passwords SET salt=?,verifier=? WHERE owner=(${valid}) AND owner IN (SELECT owner FROM verified_email) RETURNING owner`,
      salt,
      await derive(password, salt),
      hash,
      action,
      now,
    ).first();
    return updated ? reply({ ok: true }) : deny(403);
  }
  if (pilot && url.origin !== "https://uji.magangkuy.xyz") return deny(403);
  const issuer = pilot?.issuer ?? liveIssuer;
  const clerk = pilot?.key ?? publicClerk(env.CLERK_PUBLISHABLE_KEY, url.origin);
  if (route === "options") return reply({ google: !!env.GOOGLE_CLIENT_ID, clerk });
  if (route === "clerk") {
    if (!clerk || typeof input.token !== "string") return deny(403);
    const proof = await authenticate(input.token, issuer, url.origin).catch(() => null);
    if (!proof?.reverified) return deny(403);
    const found = await query(
      "SELECT owner FROM clerk_users WHERE issuer=? AND subject=?",
      issuer,
      proof.subject,
    ).first<{ owner: string }>();
    let owner: string = crypto.randomUUID();
    const ops = [
      query("DELETE FROM clerk_exchanges WHERE expires<=?", now),
      query("INSERT INTO clerk_exchanges VALUES(?,?)", await digest(input.token), now + 600),
    ];
    if (input.action === "link") {
      const local = await query(
        "SELECT owner FROM sessions WHERE digest=? AND host=? AND expires>? AND issued>=?",
        ...scope,
        now - 300,
      ).first<{ owner: string }>();
      if (!local || input.id !== local.owner) return deny(403);
      if (found && found.owner !== local.owner) return deny(409);
      owner = local.owner;
    } else if (input.action === "login") {
      if (get(sessionCookie) && (await query(bySession, ...scope).first())) return deny(409);
      if (found) owner = found.owner;
      else ops.push(query("INSERT INTO owners(id,created) VALUES(?,?)", owner, now));
    } else return deny(400);
    if (!found)
      ops.push(query("INSERT INTO clerk_users VALUES(?,?,?)", issuer, proof.subject, owner));
    try {
      return await enter(owner, ops);
    } catch (e) {
      if (String(e).includes("UNIQUE")) return deny(409);
      throw e;
    }
  }
  if (route === "google") {
    const client = env.GOOGLE_CLIENT_ID;
    if (!client) return deny(503);
    if (input.action === "start") {
      const flow = token(),
        nonce = token();
      await db.batch([
        query("DELETE FROM challenges WHERE expires<=?", now),
        query(
          "INSERT INTO challenges VALUES(?,?,?,?,?,?)",
          await digest(flow),
          nonce,
          host,
          "google",
          null,
          now + 600,
        ),
      ]);
      const args = new URLSearchParams({
        client_id: client,
        redirect_uri: url.origin + "/jelajah",
        response_type: "id_token",
        scope: "openid email",
        nonce,
        state: nonce,
        prompt: "select_account",
      });
      return reply(
        { url: "https://accounts.google.com/o/oauth2/v2/auth?" + args },
        200,
        cookie(flowCookie, flow, 600),
      );
    }
    const flow = await query(
      "DELETE FROM challenges WHERE digest=? AND host=? AND expires>? AND action='google' RETURNING challenge",
      await digest(get(flowCookie)),
      host,
      now,
    ).first<{ challenge: string }>();
    if (!flow || flow.challenge !== input.state || typeof input.credential !== "string")
      return deny(403);
    const sub = await googleSubject(input.credential, client, flow.challenge).catch(() => null);
    if (!sub) return deny(403);
    const found = await query("SELECT owner FROM google_users WHERE subject=?", sub).first<{
      owner: string;
    }>();
    if (found) return enter(found.owner);
    const owner = crypto.randomUUID();
    return enter(owner, [
      query("INSERT INTO owners(id,created) VALUES(?,?)", owner, now),
      query("INSERT INTO google_users VALUES(?,?)", sub, owner),
    ]);
  }
  if (route === "password") {
    const { action, password } = input;
    if (typeof password !== "string" || password.length < 12 || password.length > 128)
      return deny(422);
    if (action === "login") {
      const login = normalize(input.login);
      if (!login || login.length > 254) return deny(422);
      const user = await query(
        "SELECT owner,salt,verifier FROM passwords WHERE username=? OR email=?",
        login,
        login,
      ).first<{ owner: string; salt: string; verifier: string }>();
      const hash = await derive(password, user?.salt ?? token());
      if (!user || !same(hash, user.verifier)) return deny(403);
      return enter(user.owner, [], user.verifier);
    }
    if (clerk && action === "signup") return deny(403);
    if (action !== "signup" && action !== "attach") return deny(400);
    const email = normalize(input.email),
      username = normalize(input.username);
    if (!validNames(username, email)) return deny(422);
    let owner: string = crypto.randomUUID();
    const ops: Statement[] = [];
    if (action === "attach") {
      const active = await query(
        "SELECT owner FROM sessions WHERE digest=? AND host=? AND expires>? AND issued>=?",
        ...scope,
        now - 300,
      ).first<{ owner: string }>();
      if (!active || active.owner !== input.id) return deny(403);
      owner = active.owner;
    } else ops.push(query("INSERT INTO owners(id,created) VALUES(?,?)", owner, now));
    const salt = token();
    ops.push(
      query(
        "INSERT INTO passwords VALUES(?,?,?,?,?)",
        owner,
        username,
        email,
        salt,
        await derive(password, salt),
      ),
    );
    try {
      return await enter(owner, ops);
    } catch (e) {
      if (String(e).includes("UNIQUE")) return deny(409);
      throw e;
    }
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
      "DELETE FROM challenges WHERE digest=? AND host=? AND expires>? AND action IN ('register','login','link') RETURNING action,subject,challenge",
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
    return enter(owner, ops);
  }
  const active = await query(
    "SELECT owner,issued FROM sessions WHERE digest=? AND host=? AND expires>?",
    ...scope,
  ).first<{ owner: string; issued: number }>();
  if (!active || input.id !== active.owner) return deny(401);
  if (route === "alias") {
    const owner = active.owner;
    const info = await aliasInfo(env, owner, now);
    if (!info) return deny(404);
    const address = info.local + "@" + domain;
    const registration = gmail(info.login);
    const action = input.action;
    if (action === "status")
      return reply({
        address,
        active: !!info.active,
        confirmed: !!info.confirmed,
        registered: !!registration,
        eligible: !!info.login,
        pending: !!info.pending,
        automatic: automated(env),
        checked: !!info.last_check,
      });
    if (!info.login) return deny(403);
    if (action === "pause") {
      await query(
        "UPDATE student_alias SET active=0,last_check=0 WHERE owner=? AND active=1",
        owner,
      ).run();
      return reply({ ok: true });
    }
    if (info.active) return reply({ status: "active" });
    if (!info.confirmed && !registration) {
      if (action === "request") {
        const target = gmail(input.gmail);
        if (!target) return deny(422);
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 100000000).padStart(
          8,
          "0",
        );
        const hash = await digest(owner + "-" + code);
        const saved = await query(
          `INSERT INTO alias_challenge VALUES(?,?,?,?,0)
        ON CONFLICT(owner) DO UPDATE SET gmail=excluded.gmail,digest=excluded.digest,issued=excluded.issued,tries=0 WHERE alias_challenge.issued<=? RETURNING owner`,
          owner,
          target,
          hash,
          now,
          now - 300,
        ).first();
        if (!saved) return deny(429);
        await send(
          env,
          target,
          "Konfirmasi Gmail untuk Magangkuy",
          `Kode aktivasi email mahasiswa: ${code}. Berlaku 10 menit. Masukkan hanya di menu Akun Magangkuy milikmu. Jangan bagikan kode ini. Abaikan jika kamu tidak meminta penerusan.`,
        );
        return reply({ status: "code" });
      }
      if (action !== "confirm" || typeof input.code !== "string" || !/^\d{8}$/.test(input.code))
        return deny(422);
      const hash = await digest(owner + "-" + input.code);
      const valid = await query(
        "UPDATE alias_challenge SET tries=tries+1 WHERE owner=? AND issued>? AND tries<5 RETURNING digest",
        owner,
        now - 600,
      ).first<{ digest: string }>();
      if (!valid || !same(hash, valid.digest)) return deny(403);
      const confirmed = await query(
        `UPDATE student_alias SET gmail=(SELECT gmail FROM alias_challenge WHERE owner=? AND digest=?),confirmed=? WHERE owner=? AND confirmed IS NULL AND EXISTS(SELECT 1 FROM alias_challenge WHERE owner=? AND digest=?) RETURNING owner`,
        owner,
        hash,
        now,
        owner,
        owner,
        hash,
      ).first();
      if (!confirmed) return deny(409);
      await query("DELETE FROM alias_challenge WHERE owner=?", owner).run();
    } else if (action !== "activate") return deny(400);
    const reserved = await query(
      `UPDATE student_alias SET gmail=coalesce(gmail,?),confirmed=coalesce(confirmed,?),last_check=? WHERE owner=? AND active=0 AND last_check<=? RETURNING gmail`,
      registration,
      now,
      now,
      owner,
      now - 30,
    ).first<{ gmail: string }>();
    if (!reserved) return deny(429);
    let status: Awaited<ReturnType<typeof provision>>;
    try {
      status = await provision(env, info.local, reserved.gmail);
    } catch (err) {
      return reply(
        { error: 503, code: err instanceof RoutingError ? err.message : "ROUTING_UNAVAILABLE" },
        503,
      );
    }
    if (status === "active") {
      const ok = await query(
        "UPDATE student_alias SET active=1 WHERE owner=? AND gmail=? AND last_check=? RETURNING owner",
        owner,
        reserved.gmail,
        now,
      ).first();
      if (!ok) return deny(409);
    }
    return reply({ status });
  }
  if (route === "digest") {
    const info = await query(
      `SELECT email,json_array_length(payload,'$.entries') AS entries,json_array_length(payload,'$.saved') AS saved
       FROM passwords JOIN verified_email USING(owner) JOIN owners ON owners.id=passwords.owner
       WHERE passwords.owner=? AND passwords.owner=(${bySession})`,
      active.owner,
      ...scope,
    ).first<{ email: string; entries: number; saved: number }>();
    if (!info) return deny(403);
    const reserved = await query(
      "INSERT INTO digest_delivery VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET issued=excluded.issued WHERE digest_delivery.issued<=? RETURNING owner",
      active.owner,
      now,
      now - 3600,
    ).first();
    if (!reserved) return deny(429);
    await sendDigest(env, info.email, info.entries, info.saved);
    return reply({ ok: true });
  }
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
