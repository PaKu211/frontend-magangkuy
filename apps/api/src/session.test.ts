import { profileResponse } from "@mk/contracts";
import { generateKeyPair, SignJWT } from "jose";
import { expect, it, vi } from "vitest";
import { profileFixture } from "../../../packages/db/profile-fixture";
import { createApp } from "./app";
import { connectDatabase } from "./database";
import { authenticate } from "./session";

it("reads only verified application roles and recent second-factor evidence", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const issuer = "https://identity.example.org";
  const origin = "https://app.example.org";
  const verify = async (claims: Record<string, unknown>, verifiedOnly = false) => {
    const token = await new SignJWT({ sid: "sess_Test", azp: origin, ...claims })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(issuer)
      .setSubject("user_Test")
      .setIssuedAt(typeof claims.iat === "number" ? claims.iat : Math.floor(Date.now() / 1000))
      .setNotBefore("0s")
      .setExpirationTime("1m")
      .sign(privateKey);
    return authenticate(token, issuer, origin, async () => publicKey, verifiedOnly);
  };
  for (const mk_verified of [undefined, false, "true", 1]) {
    await expect(verify({ mk_verified, mk_role: "campus_admin" }, true)).rejects.toThrow(
      "invalid session",
    );
  }
  expect(await verify({ mk_verified: true }, true)).toMatchObject({ subject: "user_Test" });
  expect(await verify({ mk_role: "campus_admin", fva: [1, 1] })).toMatchObject({
    role: "campus_admin",
    mfa: true,
  });
  for (const fva of [undefined, [-1, -1], [0, -1], [0, 10], [0, "1"], [0, 1, 1]]) {
    expect((await verify({ mk_role: "campus_admin", fva })).mfa).toBeUndefined();
  }
  expect((await verify({ fva: [4, -1] })).reverified).toBe(true);
  for (const fva of [undefined, [-1, 0], [5, 0], ["0", -1], [0], [-2, -1]]) {
    expect((await verify({ fva })).reverified).toBeUndefined();
  }
  expect(
    (await verify({ fva: [0, -1], iat: Math.floor(Date.now() / 1000) - 65 })).reverified,
  ).toBeUndefined();
  expect((await verify({ mk_role: "company" })).role).toBe("company");
  expect((await verify({ mk_role: "student" })).role).toBe("student");
  expect(
    (await verify({ unsafe_metadata: { magangkuy_role: "campus_admin" }, mfa: true })).role,
  ).toBeUndefined();
  expect((await verify({ mk_role: "admin", fva: [0, 0] })).role).toBeUndefined();
  await expect(verify({ azp: "https://other.example.org" })).rejects.toThrow();
});

const connect = vi.hoisted(() => vi.fn());
vi.mock("postgres", () => ({ default: connect }));

it("T01–02 isolates signed sessions and distinguishes revoked access from a stale profile", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const env = {
    AUTH_ENABLED: "true",
    APP_ORIGIN: "https://app.example.org",
    CLERK_ISSUER: "https://identity.example.org",
    DATABASE_URL: "unused",
  };
  const api = createApp((token, issuer, origin) =>
    authenticate(token, issuer, origin, async () => publicKey),
  );
  const sign = (id: string) =>
    new SignJWT({ sid: `sess_${id}`, azp: env.APP_ORIGIN, mk_role: "student" })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(env.CLERK_ISSUER)
      .setSubject(`user_${id}`)
      .setIssuedAt()
      .setNotBefore("0s")
      .setExpirationTime("2m")
      .sign(privateKey);
  const request = (token: string, patch?: object, version = 1) =>
    api.request(
      "/api/v1/me",
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "If-Match": `"${version}"`,
        },
        ...(patch ? { method: "PATCH", body: JSON.stringify(patch) } : {}),
      },
      env,
    );
  const read = async (token: string) => profileResponse.parse(await (await request(token)).json());
  const { db, connection } = await profileFixture();
  connect.mockReturnValue(connection);
  try {
    const a = await sign("A"),
      b = await sign("B");
    const first = await read(a);
    expect(await read(a)).toEqual(first);
    expect((await request(a, { role: "campus_admin" })).status).toBe(422);
    const patch = { displayName: "Sintetis A", timezone: "Asia/Makassar" };
    expect((await request(a, patch)).status).toBe(200);
    expect((await request(a, patch)).status).toBe(412);
    const other = await read(b);
    expect(other.data.id).not.toBe(first.data.id);
    expect(other.data.displayName).toBe(first.data.displayName);
    expect(await read(a)).toMatchObject({ version: 2, data: patch });
    await db.query("update mk.users set state='suspended' where id=$1", [first.data.id]);
    expect((await request(a)).status).toBe(403);
    expect((await request(a, patch, 2)).status).toBe(403);
    expect(await read(b)).toEqual(other);
  } finally {
    connect.mockReset();
    await db.close();
  }
}, 30000);

it("keeps TLS verification on direct URLs and rejects a mismatched Hyperdrive target", () => {
  const url = "postgres://binding.hyperdrive.local/postgres";
  connectDatabase(url);
  expect(connect).toHaveBeenLastCalledWith(url, expect.objectContaining({ ssl: "verify-full" }));
  const binding = {
    host: "binding.hyperdrive.local",
    connectionString: "postgres://database.example.org/postgres",
    connect: () => undefined,
  };
  const host = `${"a".repeat(32)}.workers.alt`;
  const edge = `postgres://${host}/postgres`;
  connectDatabase({ ...binding, host, connectionString: edge });
  expect(connect).toHaveBeenLastCalledWith(edge, expect.objectContaining({ ssl: false }));
  connectDatabase(edge);
  expect(connect).toHaveBeenLastCalledWith(edge, expect.objectContaining({ ssl: "verify-full" }));
  for (const bad of ["fake.workers.alt", `${host}.example.org`, host.replace(".alt", ".dev")]) {
    expect(() =>
      connectDatabase({ ...binding, host: bad, connectionString: `postgres://${bad}/postgres` }),
    ).toThrow("Invalid Hyperdrive binding");
  }
  expect(() => connectDatabase(binding)).toThrow("Invalid Hyperdrive binding");
  expect(() => connectDatabase({ ...binding, host: "database.example.org" })).toThrow(
    "Invalid Hyperdrive binding",
  );
});
