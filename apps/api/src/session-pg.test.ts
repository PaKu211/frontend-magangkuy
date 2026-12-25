import { profileResponse } from "@mk/contracts";
import { generateKeyPair, SignJWT } from "jose";
import { expect, it } from "vitest";
import { createApp } from "./app";
import { authenticate } from "./session";

it.runIf(process.env.MK_TEST_PASSWORD)(
  "T01–02, T11 signed sessions stay isolated through native PostgreSQL TLS",
  async () => {
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const env = {
      AUTH_ENABLED: "true",
      PERSONAL_ENABLED: "true",
      CLERK_ISSUER: "https://identity.example.org",
      APP_ORIGIN: "https://app.example.org",
      HYPERDRIVE: {
        connectionString: `postgres://mk_test_api:${process.env.MK_TEST_PASSWORD}@127.0.0.1:${process.env.PGPORT}/postgres`,
      },
    };
    const app = createApp((token, issuer, origin) =>
      authenticate(token, issuer, origin, async () => publicKey),
    );
    const sign = (id: string, expiry = "2m", firstFactorAge?: number) =>
      new SignJWT({
        azp: env.APP_ORIGIN,
        sid: `sess_${id}`,
        mk_role: "student",
        fva: firstFactorAge === undefined ? undefined : [firstFactorAge, -1],
      })
        .setProtectedHeader({ alg: "RS256" })
        .setSubject(`user_${id}`)
        .setIssuer(env.CLERK_ISSUER)
        .setIssuedAt()
        .setNotBefore("0s")
        .setExpirationTime(expiry)
        .sign(privateKey);
    const call = (token: string, body?: object) =>
      app.request(
        "/api/v1/me",
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Origin: env.APP_ORIGIN,
            "Content-Type": "application/json",
            "If-Match": '"1"',
          },
          ...(body ? { method: "PATCH", body: JSON.stringify(body) } : {}),
        },
        env,
      );
    const a = await sign("NativeA"),
      b = await sign("NativeB");
    const read = async (token: string) => profileResponse.parse(await (await call(token)).json());
    const before = await read(b);
    expect((await call(await sign("NativeA", "-1s"))).status).toBe(401);
    expect((await call(a, { role: "campus_admin" })).status).toBe(422);
    const patch = { displayName: "Uji A", timezone: "Asia/Jayapura" };
    expect((await call(a, patch)).status).toBe(200);
    expect((await call(a, patch)).status).toBe(412);
    const fresh = await read(await sign("NativeA"));
    expect(fresh.data.id).not.toBe(before.data.id);
    expect(fresh).toMatchObject({ version: 2, data: patch });
    expect(await read(b)).toEqual(before);

    const base = "/api/v1/me/privacy-requests";
    const key = crypto.randomUUID();
    const privacy = (token: string, path = "", body?: object) =>
      app.request(
        base + path,
        {
          method: body || path ? "POST" : "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Origin: env.APP_ORIGIN,
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        env,
      );
    const expiredFactor = await sign("NativeA", "2m", 5);
    const input = { kind: "export", format: "json" };
    for (const body of [input, { kind: "erase", confirm: true }]) {
      const denied = await privacy(expiredFactor, "", body);
      expect(denied.status).toBe(403);
      expect(await denied.json()).toMatchObject({ error: { code: "REVERIFICATION_REQUIRED" } });
    }
    expect(await (await privacy(a)).json()).toMatchObject({ items: [] });
    const verified = await sign("NativeA", "2m", 0);
    const receipt = await privacy(verified, "", input);
    expect(receipt.status).toBe(202);
    const path = `/${(await receipt.json()).data.id}/download`;
    expect((await privacy(expiredFactor, path)).status).toBe(403);
    expect((await privacy(await sign("NativeB", "2m", 0), path)).status).toBe(404);
    const download = await privacy(verified, path);
    expect(download.status).toBe(200);
    expect(await download.text()).toContain(patch.displayName);
  },
);
