import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export async function googleSubject(idToken: string, audience: string, nonce: string) {
  const { payload } = await jwtVerify(idToken, keys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience,
    algorithms: ["RS256"],
    maxTokenAge: "10m",
    requiredClaims: ["exp", "iat", "sub", "nonce"],
  });
  if (
    !payload.sub ||
    !nonce ||
    payload.nonce !== nonce ||
    payload.email_verified !== true ||
    (payload.azp && payload.azp !== audience)
  )
    throw Error("Invalid identity");
  return payload.sub;
}
export const normalize = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
export function validNames(username: string, email: string) {
  return (
    /^[a-z0-9][a-z0-9_.-]{2,29}$/.test(username) &&
    email.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  );
}
export async function derive(password: string, salt: string) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  // Cloudflare Workers caps WebCrypto PBKDF2 at 100,000 iterations per call.
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytes.encode(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
