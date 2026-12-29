import catalog from "./public";
import { accounts, type PersonalBindings } from "./public-accounts";

export const pilotOrigin = "https://uji.magangkuy.xyz";
type Env = Pick<PersonalBindings, "ACCOUNT_LIMIT"> & {
  PILOT_DB: NonNullable<PersonalBindings["PERSONAL_DB"]>;
  CLERK_TEST_KEY: string;
  ASSETS: Parameters<typeof catalog.fetch>[1]["ASSETS"];
};
export function pilotIssuer(key: string) {
  try {
    if (!key.startsWith("pk_test_")) return null;
    const host = atob(key.slice(8));
    return /^[a-z0-9-]+\.clerk\.accounts\.dev\$$/.test(host)
      ? "https://" + host.slice(0, -1)
      : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.origin !== pilotOrigin) return new Response(null, { status: 404 });
    const issuer = pilotIssuer(env.CLERK_TEST_KEY);
    if (!issuer || !env.PILOT_DB || !env.ACCOUNT_LIMIT) return new Response(null, { status: 503 });
    const path = url.pathname;
    if (path.startsWith("/api/v1/account/")) {
      if (!/^\/api\/v1\/account\/(options|clerk|state|save|logout|delete)$/.test(path))
        return new Response(null, { status: 404 });
      return accounts(
        request,
        { ACCOUNT_LIMIT: env.ACCOUNT_LIMIT, PERSONAL_DB: env.PILOT_DB },
        undefined,
        { issuer, key: env.CLERK_TEST_KEY },
      ).catch(() => Response.json({ error: 503 }, { status: 503 }));
    }
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    const login = path === "/masuk-clerk";
    const page = login || path === "/surat" || path === "/";
    const res = await catalog.fetch(
      page ? new Request(pilotOrigin + "/jelajah", { method: request.method }) : request,
      {
        ASSETS: env.ASSETS,
        AI_LIMIT: { limit: async () => ({ success: false }) },
        KEENABLE_MODE: "off",
      },
    );
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    if (login) {
      out.headers.set("Cache-Control", "no-store");
      out.headers.set(
        "Content-Security-Policy",
        `default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; script-src 'self' https://*.protect.clerk.com ${issuer} https://challenges.cloudflare.com; connect-src 'self' https://*.protect.clerk.com:* ${issuer} https://api.clerk.com; font-src 'self' data:; frame-src 'self' https://*.protect.clerk.com https://challenges.cloudflare.com https://*.clerk.accounts.dev; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; worker-src 'self' blob:`,
      );
    }
    return out;
  },
};
