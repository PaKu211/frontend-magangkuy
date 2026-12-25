import { readFileSync } from "node:fs";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { convertV4MiniflareOptions, Miniflare, Response as WorkerResponse } from "miniflare";
import { expect, it } from "vitest";

it.runIf(process.env.MK_WORKER_BUNDLE && process.env.MK_TEST_PASSWORD)(
  "T01 Worker bundle reaches PostgreSQL through the local Hyperdrive binding",
  async () => {
    const issuer = "https://identity.example.org",
      origin = "https://app.example.org";
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const keys = [{ ...(await exportJWK(publicKey)), kid: "local", alg: "RS256" }];
    const token = (id: string, age = 0) =>
      new SignJWT({ sid: `sess_${id}`, azp: origin, mk_role: "student", fva: [age, -1] })
        .setProtectedHeader({ alg: "RS256", kid: "local" })
        .setSubject(`user_${id}`)
        .setIssuer(issuer)
        .setIssuedAt()
        .setNotBefore("0s")
        .setExpirationTime("1m")
        .sign(privateKey);
    const worker = (ca: string) =>
      new Miniflare(
        convertV4MiniflareOptions({
          cf: false,
          modules: true,
          compatibilityDate: "2026-01-01",
          compatibilityFlags: ["nodejs_compat"],
          script: readFileSync(String(process.env.MK_WORKER_BUNDLE), "utf8"),
          bindings: {
            CLERK_ISSUER: issuer,
            APP_ORIGIN: origin,
            AUTH_ENABLED: "true",
            PERSONAL_ENABLED: "true",
            CATALOG_ENABLED: "true",
          },
          hyperdrives: {
            HYPERDRIVE: `postgres://mk_test_api:${process.env.MK_TEST_PASSWORD}@127.0.0.1:${process.env.PGPORT}/postgres?sslmode=verify-full&sslrootcert=${encodeURIComponent(ca)}`,
          },
          outboundService: async (request) =>
            request.url === `${issuer}/.well-known/jwks.json`
              ? WorkerResponse.json({ keys })
              : new WorkerResponse(null, { status: 403 }),
        }),
      );
    const rejected = worker(String(process.env.MK_TEST_OTHER_CA));
    try {
      const failure = await rejected.dispatchFetch(`${origin}/api/v1/listings?limit=1`);
      expect(failure.status).toBe(503);
      expect(await failure.json()).toEqual({ error: { code: "CATALOG_UNAVAILABLE" } });
    } finally {
      await rejected.dispose();
    }
    const mf = worker(String(process.env.NODE_EXTRA_CA_CERTS));
    try {
      const call = (path: string, jwt?: string) =>
        mf.dispatchFetch(`${origin}/api/v1/${path}`, {
          headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
        });
      expect((await call("me")).status).toBe(401);
      const listings = await call("listings?limit=1");
      expect(listings.status).toBe(200);
      expect(await listings.json()).toMatchObject({
        persistent: true,
        items: [{ id: expect.any(String) }],
      });
      const a = await token("Owner"),
        b = await token("Applicant");
      const profile = async (jwt: string) => {
        const response = await call("me", jwt);
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toContain("no-store");
        return ((await response.json()) as { data: { id: string } }).data.id;
      };
      const first = await profile(a);
      expect(first).toBeTruthy();
      expect(await profile(b)).not.toBe(first);
      expect(await profile(a)).toBe(first);
      const path = "me/privacy-requests";
      const key = crypto.randomUUID();
      const submit = (jwt: string) =>
        mf.dispatchFetch(`${origin}/api/v1/${path}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            Origin: origin,
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          body: JSON.stringify({ kind: "export", format: "csv" }),
        });
      const refused = await submit(await token("Owner", 5));
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ error: { code: "REVERIFICATION_REQUIRED" } });
      const receipt = await submit(a);
      expect(receipt.status).toBe(202);
      const { data } = (await receipt.json()) as { data: { id: string } };
      expect(data.id).toBeTruthy();
      expect(await (await submit(a)).json()).toMatchObject({ data: { id: data.id } });
      expect((await call(`${path}/${data.id}`, b)).status).toBe(404);
      expect((await call(`${path}/${data.id}`, a)).status).toBe(200);
    } finally {
      await mf.dispose();
    }
  },
  30000,
);
