// Only call documented endpoints. Do not log response bodies, headers or provider errors.
import { inspect } from "./check-clerk.mjs";
import { checkRouting } from "./check-routing.mjs";

const site = "https://magangkuy.xyz";
const staging = "https://magangkuy-staging.mlar.workers.dev";
const accounts = "https://magangkuy-accounts.mlar.workers.dev";

export async function services(request = fetch, clerk = inspect, routingToken = "") {
  async function read(label, origin, catalog = false) {
    const path = catalog ? "/api/v1/listings?limit=18" : "/api/v1/health";
    try {
      const response = await request(origin + path, {
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(12000),
      });
      if (
        response.status !== 200 ||
        !response.headers.get("content-type")?.includes("application/json")
      )
        return { label, ok: false, detail: `HTTP ${response.status}, perlu JSON` };
      const data = await response.json();
      if (!catalog) return { label, ok: data?.status === "ok" };
      const items = data?.items;
      const ok =
        data?.persistent === true &&
        Array.isArray(items) &&
        items.length > 0 &&
        items.every(
          (job) =>
            typeof job?.id === "string" &&
            job.id &&
            typeof job.title === "string" &&
            job.title.trim(),
        ) &&
        new Set(items.map((job) => job.id)).size === items.length;
      return {
        label,
        ok,
        detail: ok ? `${items.length} posisi pada halaman pertama` : "Cek sumber katalog",
      };
    } catch {
      return { label, ok: false, detail: "Periksa jaringan atau format respons" };
    }
  }
  const [api, catalog, demo, workspace, login, mail] = await Promise.all([
    read("API publik", site),
    read("Katalog publik", site, true),
    read("Katalog staging", staging, true),
    read("API akun akademik", accounts),
    clerk(request),
    routingToken.trim() ? checkRouting(routingToken, request) : [],
  ]);
  return {
    public: [api, catalog],
    academic: [demo, workspace],
    clerk: login,
    routing: mail.length
      ? mail.map(({ label, ok, status }) => ({
          label,
          ok,
          detail: status ? `HTTP ${status}` : "Periksa jaringan",
        }))
      : [
          {
            label: "Penerusan email",
            ok: null,
            detail: "ROUTING_API_TOKEN tidak tersedia di proses lokal",
          },
        ],
  };
}

export function passed(report, strict) {
  const rows = strict ? Object.values(report).flat() : report.public;
  return rows.length > 0 && rows.every((row) => row.ok === true);
}

if (import.meta.main) {
  const strict = process.argv.includes("--strict");
  const report = await services(fetch, inspect, process.env.ROUTING_API_TOKEN);
  for (const [group, rows] of Object.entries(report)) {
    console.log(`\n[${group}]`);
    for (const { label, ok, detail } of rows)
      console.log(ok === null ? "BELUM DIUJI" : ok ? "OK" : "GAGAL", label, detail ?? "");
  }
  console.log("\nKode keluar memeriksa", strict ? "semua baris." : "API dan katalog publik saja.");
  console.log("Cek Sentry, D1, Keenable dan login nyata secara terpisah. Lihat docs/SETUP.md.");
  if (!passed(report, strict)) process.exitCode = 1;
}
