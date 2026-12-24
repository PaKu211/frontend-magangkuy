import { generateKeyPair, SignJWT } from "jose";
import { expect, it } from "vitest";
import { authenticate } from "./session";

it("reads only verified application roles and recent second-factor evidence", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const issuer = "https://identity.example.org";
  const origin = "https://app.example.org";
  const verify = async (claims: Record<string, unknown>) => {
    const token = await new SignJWT({ sid: "sess_Test", azp: origin, ...claims })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(issuer)
      .setSubject("user_Test")
      .setIssuedAt()
      .setNotBefore("0s")
      .setExpirationTime("1m")
      .sign(privateKey);
    return authenticate(token, issuer, origin, async () => publicKey);
  };
  expect(await verify({ mk_role: "campus_admin", fva: [1, 1] })).toMatchObject({
    role: "campus_admin",
    mfa: true,
  });
  for (const fva of [undefined, [-1, -1], [0, -1], [0, 10], [0, "1"], [0, 1, 1]]) {
    expect((await verify({ mk_role: "campus_admin", fva })).mfa).toBeUndefined();
  }
  expect((await verify({ mk_role: "company" })).role).toBe("company");
  expect((await verify({ mk_role: "student" })).role).toBe("student");
  expect(
    (await verify({ unsafe_metadata: { magangkuy_role: "campus_admin" }, mfa: true })).role,
  ).toBeUndefined();
  expect((await verify({ mk_role: "admin", fva: [0, 0] })).role).toBeUndefined();
  await expect(verify({ azp: "https://other.example.org" })).rejects.toThrow();
});
