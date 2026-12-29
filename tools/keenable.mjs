// Operator-only. One search, no automatic retries or public/keyless fallback.

import { isAbsolute } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

function reserve(file, month, limit) {
  const db = new DatabaseSync(file);
  try {
    db.exec(
      "CREATE TABLE IF NOT EXISTS searches (month TEXT PRIMARY KEY, attempts INTEGER NOT NULL)",
    );
    const write = db.prepare(
      "INSERT INTO searches VALUES (?,1) ON CONFLICT(month) DO UPDATE SET attempts=attempts+1 WHERE attempts < ?",
    );
    if (!write.run(month, limit).changes) throw Error("Batas bulanan tercapai.");
  } finally {
    db.close();
  }
}

export async function discover(topic, env, send = fetch, now = new Date()) {
  const { KEENABLE_API_KEY: key, KEENABLE_UNTIL: end, KEENABLE_LEDGER: file } = env;
  if (env.KEENABLE_ENABLED !== "true" || !key?.trim()) throw Error("Keenable nonaktif.");
  if (
    end !== undefined &&
    (!/^\d{4}-\d\d-\d\d$/.test(end) ||
      !(Date.parse(end) > now.getTime()) ||
      new Date(end).toISOString().slice(0, 10) !== end)
  )
    throw Error("Tanggal Keenable tidak valid atau sudah lewat.");
  if (!/^[\p{L}][\p{L} -]{1,69}$/u.test(topic ?? ""))
    throw Error("Gunakan bidang dan lokasi publik saja.");
  if (env.KEENABLE_MONTHLY_REQUESTS !== undefined) {
    const limit = Number(env.KEENABLE_MONTHLY_REQUESTS);
    if (!Number.isSafeInteger(limit) || limit <= 0 || !file || !isAbsolute(file))
      throw Error("Batas lokal membutuhkan jumlah positif dan path ledger absolut.");
    reserve(file, now.toISOString().slice(0, 7), limit);
  }
  const response = await send("https://api.keenable.ai/v1/search", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", "X-API-Key": key },
    body: JSON.stringify({ query: `lowongan magang ${topic}`, max_results: 5 }),
  });
  if (!response.ok) throw Error("Pencarian gagal.");
  const { results } = await response.json();
  if (!Array.isArray(results)) throw Error("Respons tidak valid.");
  const unique = new Map();
  for (const row of results.slice(0, 5)) {
    if (
      typeof row?.url !== "string" ||
      typeof row.title !== "string" ||
      !row.title.trim() ||
      row.url.length > 2000 ||
      !URL.canParse(row.url)
    )
      continue;
    const url = new URL(row.url);
    if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2000)
      continue;
    unique.set(url.href, { title: row.title.trim().slice(0, 140), sourceUrl: url.href });
  }
  return [...unique.values()];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const rows = await discover(process.argv[2], process.env);
    process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`);
  } catch {
    console.error(
      "Pencarian tidak tersedia. Periksa topik, konfigurasi, masa aktif, kuota dan layanan. Publikasi manual tetap tersedia.",
    );
    process.exitCode = 1;
  }
}
