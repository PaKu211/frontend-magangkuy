// Read-only production checks. No user credentials, accounts, or OAuth requests.
import { resolveCname } from "node:dns/promises";
import { pathToFileURL } from "node:url";

const site = "https://magangkuy.xyz";
const host = "clerk.magangkuy.xyz";
const frontend = `https://${host}`;

export async function inspect(request = fetch, cname = resolveCname) {
  const results = [];
  const check = (label, ok, detail = "") => results.push({ label, ok: !!ok, detail });
  async function read(label, url, options = {}, html = false) {
    try {
      const response = await request(url, {
        ...options,
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      const kind = html ? "text/html" : "application/json";
      const valid = response.status === 200 && response.headers.get("content-type")?.includes(kind);
      const data = valid && !html ? await response.json() : null;
      check(
        label,
        valid && (html || (data !== null && typeof data === "object")),
        `HTTP ${response.status}`,
      );
      return data;
    } catch {
      check(label, false, "Gagal membaca respons");
      return null;
    }
  }
  try {
    const targets = await cname(host);
    check("CNAME frontend Clerk", targets.length > 0);
  } catch {
    check("CNAME frontend Clerk", false, "Periksa DNS only dan record dari Clerk");
  }
  const environment = await read("Clerk Frontend API", `${frontend}/v1/environment`);
  if (environment) {
    const settings = environment.user_settings;
    const google = settings?.social?.oauth_google;
    check("Google untuk login", google?.enabled && google.authenticatable);
    const attrs = settings?.attributes;
    check("Email dan sandi", attrs?.email_address?.enabled && attrs.password?.enabled);
    check("Verifikasi saat mendaftar", attrs?.email_address?.verify_at_sign_up);
  }
  const keys = await read("Clerk JWKS", `${frontend}/.well-known/jwks.json`);
  if (keys) {
    check(
      "Kunci verifikasi RSA",
      Array.isArray(keys.keys) &&
        keys.keys.some(
          (key) =>
            key?.kty === "RSA" && key.kid && key.n && key.e && (!key.alg || key.alg === "RS256"),
        ),
    );
  }
  const config = await read("Opsi login Worker", `${site}/api/v1/account/options`, {
    method: "POST",
    headers: { Origin: site, "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
    body: "{}",
  });
  if (config) {
    const key = config.clerk;
    check(
      "Instance live sesuai domain",
      typeof key === "string" &&
        key.startsWith("pk_live_") &&
        Buffer.from(key.slice(8), "base64").toString() === `${host}$`,
    );
  }
  await read("Halaman masuk", `${site}/masuk-clerk`, {}, true);
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await inspect();
  for (const { label, ok, detail } of results) console.log(ok ? "OK" : "GAGAL", label, detail);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
  else console.log("Lanjutkan uji Google nyata di browser hingga data akun terbuka.");
}
