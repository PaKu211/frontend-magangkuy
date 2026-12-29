// Read-only production checks. No user credentials, accounts, or OAuth requests.
import { resolveCname } from "node:dns/promises";
import { pathToFileURL } from "node:url";

const site = "https://magangkuy.xyz";
const host = "clerk.magangkuy.xyz";
const frontend = `https://${host}`;

// Some managed resolvers do not implement CNAME queries. Preserve actual DNS failures.
async function frontendAlias(cname, request) {
  const target = "frontend-api.clerk.services";
  const normalize = (name) => name?.toLowerCase().replace(/\.$/, "");
  try {
    return (await cname(host)).some((name) => normalize(name) === target);
  } catch (error) {
    if (error.code !== "ENOTIMP") throw error;
    const response = await request(`https://cloudflare-dns.com/dns-query?name=${host}&type=CNAME`, {
      headers: { Accept: "application/dns-json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return (
      data.Status === 0 &&
      Array.isArray(data.Answer) &&
      data.Answer.some(
        (row) => row.type === 5 && normalize(row.name) === host && normalize(row.data) === target,
      )
    );
  }
}

export async function inspect(
  request = fetch,
  cname = resolveCname,
  { beforeActivation = false } = {},
) {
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
        valid && (html || (data !== null && typeof data === "object" && !Array.isArray(data))),
        `HTTP ${response.status}`,
      );
      return data;
    } catch {
      check(label, false, "Gagal membaca respons");
      return null;
    }
  }
  try {
    check("CNAME frontend Clerk", await frontendAlias(cname, request));
  } catch {
    check("CNAME frontend Clerk", false, "Periksa DNS only dan record dari Clerk");
  }
  const environment = await read("Clerk Frontend API", `${frontend}/v1/environment`);
  if (environment) {
    const settings = environment.user_settings;
    const google = settings?.social?.oauth_google;
    check(
      "Opsi Google di Clerk",
      google?.enabled === true && google.authenticatable === true && !google.not_selectable,
    );
    const attrs = settings?.attributes;
    check(
      "Email dan sandi",
      attrs?.email_address?.enabled === true && attrs.password?.enabled === true,
    );
    check("Verifikasi saat mendaftar", attrs?.email_address?.verify_at_sign_up === true);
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
    check("Google langsung nonaktif", config.google === false, "Gunakan Google melalui Clerk saja");
    const key = config.clerk;
    if (beforeActivation && key === null) return results;
    check(
      "Instance live sesuai domain",
      typeof key === "string" &&
        key.startsWith("pk_live_") &&
        Buffer.from(key.slice(8), "base64").toString() === `${host}$`,
    );
  }
  if (!beforeActivation) await read("Halaman masuk", `${site}/masuk-clerk`, {}, true);
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const beforeActivation = process.argv.includes("--before-activation");
  const results = await inspect(fetch, resolveCname, { beforeActivation });
  for (const { label, ok, detail } of results) console.log(ok ? "OK" : "GAGAL", label, detail);
  if (results.some((r) => !r.ok)) {
    process.exitCode = 1;
    const first = results.find((row) => !row.ok);
    if (first.label === "CNAME frontend Clerk")
      console.log(
        "Lengkapi DNS dari Clerk Production di Cloudflare (DNS only), lalu verifikasi domain dan sertifikat di Clerk.",
      );
    else if (first.label === "Opsi Google di Clerk")
      console.log(
        "Aktifkan Google untuk masuk dan daftar di Clerk. Cocokkan callback Google dengan Authorized Redirect URI dari Clerk.",
      );
    console.log("Lihat docs/PUBLIC-OPERATIONS.md bagian Clerk dan Google.");
  } else if (beforeActivation)
    console.log(
      "Pemeriksaan awal lulus. Periksa kredensial Google di Clerk, lalu lanjutkan aktivasi dan jalankan pnpm check:clerk.",
    );
  else
    console.log(
      "Konfigurasi publik lulus. Jalankan pnpm check:google untuk memeriksa permintaan OAuth.",
    );
}
