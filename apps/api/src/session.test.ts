import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { authenticate } from "./session";

const issuer = "https://example.clerk.accounts.dev";
const origin = "http://127.0.0.1:5173";

async function fixture() {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "synthetic-clerk-key";
  jwk.alg = "RS256";
  const key = createLocalJWKSet({ keys: [jwk] });
  const kid = "synthetic-clerk-key";
  const token = (claims: { azp?: string; iss?: string; exp?: number } = {}) =>
    new SignJWT({ sid: "sess_synthetic123", azp: claims.azp ?? origin })
      .setProtectedHeader({ alg: "RS256", kid })
      .setIssuer(claims.iss ?? issuer)
      .setSubject("user_synthetic123")
      .setIssuedAt()
      .setNotBefore(Math.floor(Date.now() / 1000) - 1)
      .setExpirationTime(claims.exp ?? "2m")
      .sign(privateKey);
  return { key, token };
}

describe("Clerk session verification", () => {
  it("accepts a synthetic signed, current session for its exact local origin", async () => {
    const { key, token } = await fixture();
    await expect(authenticate(await token(), issuer, origin, key)).resolves.toEqual({
      issuer,
      subject: "user_synthetic123",
    });
  });

  it("rejects expired tokens, a mismatched authorized party, and another issuer", async () => {
    const { key, token } = await fixture();
    await expect(
      authenticate(await token({ exp: Math.floor(Date.now() / 1000) - 10 }), issuer, origin, key),
    ).rejects.toThrow();
    await expect(
      authenticate(await token({ azp: "http://localhost:5173" }), issuer, origin, key),
    ).rejects.toThrow();
    await expect(
      authenticate(await token({ iss: "https://other.example.dev" }), issuer, origin, key),
    ).rejects.toThrow();
  });
});
