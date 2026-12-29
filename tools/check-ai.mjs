// Offline only. Never print the selected provider object, which may contain a key.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { selectProvider } from "../apps/api/src/listing-ai.ts";

export function checkAi(env) {
  if (env.AI_PROVIDER === "off") return { ok: true, message: "Asisten dimatikan." };
  const chat = selectProvider(env, false);
  const search = selectProvider(env, true);
  if (!chat) {
    if (env.AI_PROVIDER === "openrouter-free")
      return {
        ok: false,
        message: !env.OPENROUTER_API_KEY
          ? "Lengkapi OPENROUTER_API_KEY di .dev.vars untuk uji lokal."
          : "Periksa format OPENROUTER_API_KEY dan AI_DAILY_LIMIT (1–20).",
      };
    const missing =
      env.AI_PROVIDER === "openai-compatible"
        ? ["AI_BASE_URL", "AI_MODEL", "AI_API_KEY", "AI_DAILY_LIMIT"].filter(
            (key) => !env[key] || /^<.*>$/.test(env[key]),
          )
        : [];
    return {
      ok: false,
      message: missing.length
        ? `Lengkapi ${missing.join(", ")}.`
        : "Periksa AI_PROVIDER, KEENABLE_MODE, kunci, URL HTTPS, model dan batas 1–1000.",
    };
  }
  if (!search && env.KEENABLE_MODE !== "off")
    return { ok: false, message: "Periksa KEENABLE_MODE dan KEENABLE_API_KEY untuk pencarian." };
  const text =
    chat.provider === "keenable"
      ? "Teks memakai Keenable."
      : `Teks memakai ${chat.provider === "openrouter-free" ? "openrouter/free" : "Chat Completions"} dengan batas ${chat.dailyLimit} panggilan per hari.`;
  return {
    ok: true,
    message: `${text} Pencarian ${search ? (search.keyed ? "berkunci" : "publik") : "mati"}.`,
  };
}

if (import.meta.main) {
  const config = JSON.parse(readFileSync("wrangler.public.jsonc", "utf8"));
  const local = existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
  const report = checkAi({ ...config.vars, ...local });
  console.log(report.message);
  console.log("Pemeriksaan lokal tanpa koneksi. Kunci, model dan migrasi D1 belum diverifikasi.");
  if (!report.ok) process.exitCode = 1;
}
