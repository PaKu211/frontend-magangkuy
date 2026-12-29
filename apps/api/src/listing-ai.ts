import type { Job } from "@mk/contracts/catalog";
import type { PersonalBindings } from "./public-accounts";

export interface AiBindings {
  AI_PROVIDER?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
  AI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  AI_DAILY_LIMIT?: string;
  KEENABLE_MODE?: string;
  KEENABLE_API_KEY?: string;
}

type Chat = {
  provider: "openai-compatible" | "openrouter-free";
  endpoint: string;
  model: string;
  token: string;
  dailyLimit: number;
};

export function selectProvider(
  env: AiBindings,
  discovery: boolean,
): Chat | { provider: "keenable"; keyed: boolean } | null {
  const provider = env.AI_PROVIDER ?? "keenable";
  if (provider !== "keenable" && provider !== "openai-compatible" && provider !== "openrouter-free")
    return null;
  if (provider === "keenable" || discovery) {
    const mode = env.KEENABLE_MODE;
    const keyed = mode === "keyed" || (mode === "auto" && !!env.KEENABLE_API_KEY);
    if (keyed ? !env.KEENABLE_API_KEY : mode !== "public" && mode !== "auto") return null;
    return { provider: "keenable", keyed };
  }
  // Keep the dedicated key and free route independent of generic chat settings.
  const free = provider === "openrouter-free";
  const base = free ? "https://openrouter.ai/api/v1" : env.AI_BASE_URL;
  const model = free ? "openrouter/free" : env.AI_MODEL;
  const token = free ? env.OPENROUTER_API_KEY : env.AI_API_KEY;
  const limit = env.AI_DAILY_LIMIT ?? (free ? "20" : undefined);
  if (
    !base ||
    !model ||
    !token ||
    /^<.*>$/.test(token) ||
    !limit ||
    !/^[1-9]\d{0,3}$/.test(limit) ||
    Number(limit) > (free ? 20 : 1000) ||
    !/^[a-z0-9][a-z0-9._:/-]{0,127}$/i.test(model) ||
    /\s/.test(token)
  )
    return null;
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || /[?#]/.test(base)) return null;
  return {
    provider,
    endpoint: `${url.href.replace(/\/+$/, "")}/chat/completions`,
    model,
    token,
    dailyLimit: Number(limit),
  };
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function plain(value: unknown, limit: number) {
  if (typeof value !== "string") return "";
  return value
    .slice(0, 32000)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/https?:\/\/\S+|www\.\S+|[^@\s]{1,128}@\S+|(?:\+?\d[ .()-]*){9,}/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

// Only public fields from a current recruiter posting can enter the model input.
export async function listingSource(job: Job, companyOnly: boolean) {
  const match =
    /^https:\/\/jobs\.smartrecruiters\.com\/(Grab|BoschGroup|CarousellGroup)\/(\d{8,20})$/.exec(
      job.live?.url ?? "",
    );
  if (!match) return null;
  const response = await fetch(
    `https://api.smartrecruiters.com/v1/companies/${match[1]}/postings/${match[2]}`,
    {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      credentials: "omit",
    },
  );
  if (!response.ok) return null;
  const row = object(await response.json());
  if (
    row.active !== true ||
    row.visibility !== "PUBLIC" ||
    row.id !== match[2] ||
    typeof row.uuid !== "string" ||
    row.uuid.toLowerCase() !== job.id ||
    object(row.company).identifier !== match[1] ||
    object(row.location).country !== "id" ||
    object(row.typeOfEmployment).id !== "intern"
  )
    return null;
  const sections = object(object(row.jobAd).sections);
  const section = (key: string, limit: number) => plain(object(sections[key]).text, limit);
  const company = plain(job.company, 140);
  if (companyOnly) {
    const profile = section("companyDescription", 3500);
    return profile ? JSON.stringify({ company, profile }) : null;
  }
  const duties = section("jobDescription", 3500);
  const requirements = section("qualifications", 2500);
  if (!duties && !requirements) return null;
  return JSON.stringify({
    company,
    title: plain(job.title, 160),
    duties,
    requirements,
    other: section("additionalInformation", 1000),
  });
}

export async function cacheId(chat: Chat, prompt: string, source: string) {
  const data = JSON.stringify([chat.provider, chat.endpoint, chat.model, prompt, source]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, "0")).join("");
}

export const dailyLimitReached = Symbol("AI_DAILY_LIMIT");

export async function complete(
  chat: Chat,
  db: PersonalBindings["PERSONAL_DB"],
  prompt: string,
  source: string,
) {
  if (!db) return null;
  // Reserve before sending. A timeout may still be billed. Never retry automatically.
  const reservation = await db
    .prepare(`INSERT INTO ai_daily_usage(day,calls) VALUES(date('now'),1)
    ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls < ?`)
    .bind(chat.dailyLimit)
    .run();
  if (reservation.meta.changes !== 1) return dailyLimitReached;
  const response = await fetch(chat.endpoint, {
    method: "POST",
    redirect: "manual",
    credentials: "omit",
    signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${chat.token}` },
    body: JSON.stringify({
      model: chat.model,
      ...(chat.provider === "openrouter-free"
        ? { provider: { max_price: { prompt: 0, completion: 0, request: 0 } } }
        : {}),
      max_tokens: 400,
      stream: false,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: source },
      ],
    }),
  });
  if (!response.ok) return null;
  const result = object(await response.json());
  const choice = object(Array.isArray(result.choices) ? result.choices[0] : null);
  const message = object(choice.message);
  if (choice.finish_reason !== "stop" || message.refusal || message.tool_calls) return null;
  return typeof message.content === "string" ? message.content : null;
}
