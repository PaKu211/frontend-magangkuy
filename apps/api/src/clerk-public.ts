// Only trust the production Clerk frontend for this application.
export const issuer = "https://clerk.magangkuy.xyz";
export function publicClerk(key: string | undefined, origin: string) {
  if (origin !== "https://magangkuy.xyz" || !key?.startsWith("pk_live_")) return null;
  try {
    return atob(key.slice(8)) === issuer.slice(8) + "$" ? key : null;
  } catch {
    return null;
  }
}
