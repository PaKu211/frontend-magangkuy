import type { Monitoring } from "@mk/contracts/monitor";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import type { FileBindings } from "./document-store";
export type Config = Monitoring &
  FileBindings & {
    AUTH_ENABLED?: string;
    IMPORT_ENABLED?: string;
    PARTNER_ENABLED?: string;
    RECRUITMENT_ENABLED?: string;
    CAMPUS_ENABLED?: string;
    PERSONAL_ENABLED?: string;
    CATALOG_ENABLED?: string;
    CLERK_ISSUER?: string;
    APP_ORIGIN?: string;
    DATABASE_URL?: string;
    HYPERDRIVE?: { connectionString: string };
  };
export type Identity = { issuer: string; subject: string; mfa?: true };
let cache: { issuer: string; key: JWTVerifyGetKey } | undefined;
export async function authenticate(
  token: string,
  issuer: string,
  origin: string,
  key?: JWTVerifyGetKey,
): Promise<Identity> {
  if (!key) {
    if (!cache || cache.issuer !== issuer)
      cache = {
        issuer,
        key: createRemoteJWKSet(new URL("/.well-known/jwks.json", issuer), {
          timeoutDuration: 4000,
        }),
      };
    key = cache.key;
  }
  const { payload: p } = await jwtVerify(token, key, {
    algorithms: ["RS256"],
    issuer,
    requiredClaims: ["sub", "sid", "exp", "iat", "nbf", "azp"],
  });
  if (
    p.azp !== origin ||
    !p.sub?.match(/^user_[a-zA-Z0-9]+$/) ||
    typeof p.sid !== "string" ||
    !p.sid.startsWith("sess_") ||
    p.act !== undefined ||
    (p.sts !== undefined && p.sts !== "active")
  )
    throw Error("invalid session");
  const factors = p.fva;
  const recent =
    p.v === 2 &&
    Array.isArray(factors) &&
    factors.length === 2 &&
    factors.every((age) => Number.isSafeInteger(age) && age >= 0 && age < 15);
  return { issuer, subject: p.sub, ...(recent ? { mfa: true as const } : {}) };
}
