import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { expect, it, vi } from "vitest";
import { issuer } from "./clerk-public";
import { accounts } from "./public-accounts";

it("exchanges a fresh Clerk proof once, keeps a linked workspace, and isolates other subjects", async () => {
  const db = new DatabaseSync(":memory:");
  const dir = "packages/db/personal-d1";
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const origin = "https://magangkuy.xyz";
  const jwk = await exportJWK(publicKey);
  vi.stubGlobal("fetch", async (url: string) => {
    expect(String(url)).toBe(issuer + "/.well-known/jwks.json");
    return Response.json({ keys: [{ ...jwk, kid: "local" }] });
  });
  try {
    for (const name of readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort())
      db.exec(readFileSync(dir + "/" + name, "utf8"));
    const storage = {
      prepare(sql: string) {
        const stmt = db.prepare(sql);
        let values: (string | number | null)[] = [];
        return {
          bind(...args: typeof values) {
            values = args;
            return this;
          },
          async first<T>() {
            return (stmt.get(...values) ?? null) as T | null;
          },
          async run() {
            return { meta: { changes: Number(stmt.run(...values).changes) } };
          },
        };
      },
      async batch(ops: Array<{ run(): Promise<unknown> }>) {
        db.exec("BEGIN");
        try {
          for (const op of ops) await op.run();
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    };
    const key = "pk_live_" + btoa("clerk.magangkuy.xyz$");
    const send = (route: string, body?: object, cookie = "", live = true) =>
      accounts(
        new Request(origin + "/api/v1/account/" + route, {
          method: body ? "POST" : "GET",
          headers: {
            origin,
            cookie,
            "Content-Type": "application/json",
            "X-Magangkuy-Action": "account",
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
        {
          PERSONAL_DB: storage,
          ACCOUNT_LIMIT: { limit: async () => ({ success: true }) },
          CLERK_PUBLISHABLE_KEY: live ? key : "",
        },
      );
    const proof = (sub: string, fva = 0, azp = origin) =>
      new SignJWT({ azp, sid: "sess_Local", fva: [fva, -1] })
        .setIssuer(issuer)
        .setSubject(sub)
        .setIssuedAt()
        .setNotBefore("0s")
        .setExpirationTime("60s")
        .setJti(crypto.randomUUID())
        .setProtectedHeader({ alg: "RS256", kid: "local" })
        .sign(privateKey);
    const cookie = (res: Response) => res.headers.get("set-cookie")?.split(";")[0] ?? "";
    const owner = async (session: string) =>
      ((await (await send("state", undefined, session)).json()) as { id: string | null }).id;
    const signup = {
      action: "signup",
      email: "local@example.invalid",
      username: "localtest",
      password: crypto.randomUUID(),
    };
    const session = cookie(await send("password", signup, "", false));
    const id = await owner(session);
    expect(id).toBeTruthy();
    expect((await send("password", signup)).status).toBe(403);
    const login = (token: string) => send("clerk", { action: "login", token });
    expect((await login(await proof("user_A", 5))).status).toBe(403);
    expect((await login(await proof("user_A", 0, "https://invalid.example"))).status).toBe(403);
    const link = { action: "link", id, token: await proof("user_A") };
    expect((await send("clerk", link)).status).toBe(403);
    const linked = await send("clerk", link, session);
    expect(await owner(cookie(linked))).toBe(id);
    expect(await owner(session)).toBeNull();
    expect((await login(link.token)).status).toBe(409);
    expect(await owner(cookie(await login(await proof("user_A"))))).toBe(id);
    const other = cookie(await login(await proof("user_B")));
    const second = await owner(other);
    expect(second).toBeTruthy();
    expect(second).not.toBe(id);
    expect(
      (await send("clerk", { ...link, id: second, token: await proof("user_A") }, other)).status,
    ).toBe(409);
    expect((await send("delete", { id }, cookie(linked))).status).toBe(200);
    expect(db.prepare("SELECT count(*) AS n FROM clerk_users").get()?.n).toBe(1);
  } finally {
    vi.unstubAllGlobals();
    db.close();
  }
});
