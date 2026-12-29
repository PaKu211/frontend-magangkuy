import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { deliver } from "./account-email";
import { googleSubject } from "./signin";

afterEach(() => vi.unstubAllGlobals());

it("accepts a signed identity only for the expected client, nonce and verified address", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  const fetchKeys = vi.fn(async () =>
    Response.json({ keys: [{ ...jwk, kid: "fixture", alg: "RS256" }] }),
  );
  vi.stubGlobal("fetch", fetchKeys);
  const client = "fixture.apps.googleusercontent.com";
  const sign = (verified: boolean) =>
    new SignJWT({ nonce: "test-nonce", email_verified: verified, azp: client })
      .setProtectedHeader({ alg: "RS256", kid: "fixture" })
      .setAudience(client)
      .setSubject("synthetic")
      .setIssuer("https://accounts.google.com")
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(privateKey);
  const token = await sign(true);
  await expect(googleSubject(token, client, "test-nonce")).resolves.toBe("synthetic");
  expect(fetchKeys).toHaveBeenCalledWith(
    "https://www.googleapis.com/oauth2/v3/certs",
    expect.anything(),
  );
  await expect(googleSubject(token, client, "unrelated")).rejects.toThrow();
  await expect(googleSubject(token, "another", "test-nonce")).rejects.toThrow();
  await expect(googleSubject(await sign(false), client, "test-nonce")).rejects.toThrow();
});
it("selects Resend only when configured and avoids duplicate sends on failure", async () => {
  const send = vi.fn();
  const env = { EMAIL_FROM: "from@example.invalid", EMAIL: { send } };
  const to = "user@example.invalid";
  await deliver(env, to, "verify", "fixture");
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ to, text: expect.stringContaining("#verify=fixture") }),
  );
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: "test" }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", api);
  const configured = { ...env, RESEND_API_KEY: "test-only" };
  await deliver(configured, to, "reset", "other");
  expect(api).toHaveBeenCalledWith(
    "https://api.resend.com/emails",
    expect.objectContaining({
      body: expect.stringContaining("#reset=other"),
      redirect: "manual",
      headers: expect.objectContaining({ Authorization: "Bearer test-only" }),
    }),
  );
  await expect(deliver(configured, to, "reset", "other")).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(1);
});
