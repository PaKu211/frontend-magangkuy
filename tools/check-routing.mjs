import { readFile } from "node:fs/promises";

export async function checkRouting(token, request = fetch) {
  const key = token?.trim().replace(/^Bearer\s+/i, "");
  if (!key) throw new Error("ROUTING_API_TOKEN belum tersedia.");
  const { vars } = JSON.parse(
    await readFile(new URL("../wrangler.public.jsonc", import.meta.url), "utf8"),
  );
  const checks = [
    ["Tujuan akun", "accounts", vars.ROUTING_ACCOUNT_ID, "addresses"],
    ["Aturan zona", "zones", vars.ROUTING_ZONE_ID, "rules"],
  ];
  const results = [];
  for (const [label, scope, id, resource] of checks) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("ID konfigurasi tidak valid.");
    const url = `https://api.cloudflare.com/client/v4/${scope}/${id}/email/routing/${resource}?per_page=50&page=1`;
    try {
      const response = await request(url, {
        headers: { Authorization: `Bearer ${key}` },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const data = await response.json().catch(() => null);
      const code = data?.errors?.[0]?.code;
      results.push({
        label,
        ok: response.ok && data?.success === true && Array.isArray(data.result),
        status: response.status,
        code: Number.isInteger(code) ? code : null,
      });
    } catch {
      results.push({ label, ok: false, status: null, code: null });
    }
  }
  return results;
}

if (import.meta.main) {
  const checks = await checkRouting(process.env.ROUTING_API_TOKEN);
  for (const { label, ok, status, code } of checks) {
    console.log(label, ok ? "OK" : "Gagal", status ?? "galat jaringan", code ?? "");
    if (!ok) process.exitCode = 1;
  }
}
