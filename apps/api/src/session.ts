import type { Monitoring } from "@mk/contracts/monitor";
import { applicationRole } from "@mk/contracts/publishing";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import type { HyperdriveBinding } from "./database";
import type { FileBindings } from "./document-store";
export type Config = Monitoring &
  FileBindings & {
    API_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
    AUTH_ENABLED?: string;
    IMPORT_ENABLED?: string;
    PARTNER_ENABLED?: string;
    INTERNAL_DEMO_ENABLED?: string;
    CAMPUS_ENABLED?: string;
    PERSONAL_ENABLED?: string;
    CATALOG_ENABLED?: string;
    CLERK_ISSUER?: string;
    APP_ORIGIN?: string;
    DATABASE_URL?: string;
    HYPERDRIVE?: HyperdriveBinding;
  };
export type Identity = {
  issuer: string;
  subject: string;
  mfa?: true;
  reverified?: true;
  role?: "student" | "campus_admin" | "company";
};
let cache: { issuer: string; key: JWTVerifyGetKey } | undefined;
export async function authenticate(
  token: string,
  issuer: string,
  origin: string,
  key?: JWTVerifyGetKey,
  requireVerifiedEmail = false,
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
    (requireVerifiedEmail && p.mk_verified !== true) ||
    !p.sub?.match(/^user_[a-zA-Z0-9]+$/) ||
    typeof p.sid !== "string" ||
    !p.sid.startsWith("sess_") ||
    p.act !== undefined ||
    (p.sts !== undefined && p.sts !== "active")
  )
    throw Error("invalid session");
  const role = applicationRole.safeParse(p.mk_role);
  // Clerk fva is measured in minutes; privileged actions require a recent second factor.
  const mfa =
    Array.isArray(p.fva) &&
    p.fva.length === 2 &&
    p.fva.every((age) => Number.isInteger(age) && age >= 0) &&
    p.fva[1] < 10;
  const reverified =
    Array.isArray(p.fva) &&
    p.fva.length === 2 &&
    p.fva.every((age) => Number.isInteger(age) && age >= -1) &&
    p.fva[0] >= 0 &&
    p.fva[0] < 5 &&
    typeof p.iat === "number" &&
    p.iat <= Date.now() / 1000 &&
    Date.now() / 1000 - p.iat < 60;
  return {
    issuer,
    subject: p.sub,
    ...(role.success ? { role: role.data } : {}),
    ...(reverified ? { reverified: true as const } : {}),
    ...(mfa ? { mfa: true as const } : {}),
  };
}
