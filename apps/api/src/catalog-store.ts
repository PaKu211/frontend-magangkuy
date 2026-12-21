import { type Job, keys, sorts } from "@mk/contracts/catalog";
import { publicLink } from "@mk/contracts/imports";
import { identifier } from "@mk/contracts/personal";
import postgres from "postgres";

type Listing = {
  id: string;
  version: number;
  title: string;
  company: string;
  description: string;
  requirements: string;
  benefits: string | null;
  mode: "remote" | "hybrid" | "onsite";
  city: string | null;
  durationWeeks: number | null;
  payType: "paid" | "unknown" | "unpaid";
  payMin: string | null;
  payMax: string | null;
  payPeriod: string | null;
  channel: "internal" | "redirect";
  publishedAt: Date;
  closesAt: Date | null;
  expired: boolean;
  field: string | null;
  skills: string[];
  apply_url: string | null;
  as_of: string;
};
export function asJob(row: Listing): Job {
  const end = row.closesAt;
  const min = row.payType === "paid" ? row.payMin : null;
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    task: row.description,
    requirement: row.requirements,
    benefits: row.benefits || "Belum disebutkan",
    city: row.city || "Belum disebutkan",
    mode: { remote: "Remote", hybrid: "Hybrid", onsite: "Onsite" }[row.mode],
    durationWeeks: row.durationWeeks,
    verified: true,
    field: row.field || "Belum disebutkan",
    skills: [...new Set(row.skills.map((s) => s.trim()).filter(Boolean))],
    logo: parseInt(row.id.slice(0, 2), 16) % 6,
    pay: row.payType === "unpaid" ? 0 : min === null ? null : Number(min),
    published: row.publishedAt.toISOString(),
    deadline: end ? new Date(end.getTime() + 25200000 - 1).toISOString().slice(0, 10) : null,
    live: {
      asOf: row.as_of,
      version: row.version,
      closesAt: end?.toISOString() ?? null,
      expired: row.expired,
      channel: row.channel,
      url: row.channel === "redirect" && row.apply_url ? publicLink(row.apply_url) : null,
      payType: row.payType,
      min,
      max: row.payType === "paid" ? row.payMax : null,
      period: row.payPeriod,
    },
  };
}
type Search = {
  ids: string[];
  valid: boolean;
  facets: Record<string, string[]>;
  total: number;
  asOf: string;
};
export async function databaseJobs(url: string, p: URLSearchParams, id?: string) {
  const limit = Number(p.get("limit") ?? 20),
    terms = p.get("q") ?? "",
    sort = p.get("sort") ?? "newest",
    cursor = p.get("cursor");
  const filters = Object.fromEntries(keys.filter((k) => p.has(k)).map((k) => [k, p.getAll(k)]));
  const refs = p.getAll("ref");
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    terms.length > 160 ||
    !Object.hasOwn(sorts, sort) ||
    p.size > 100 ||
    refs.length > 50 ||
    [...refs, ...(cursor !== null ? [cursor] : [])].some((x) => !identifier.safeParse(x).success)
  )
    throw new RangeError();
  const db = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await db.begin("isolation level repeatable read read only", async (tx) => {
      const page =
        id || refs.length
          ? null
          : (
              await tx<
                { data: Search }[]
              >`select mk.search_catalog(${terms},${JSON.stringify(filters)}::text::jsonb,${sort},${cursor},${limit}) data`
            )[0]?.data;
      if (
        !id &&
        !refs.length &&
        (!page?.valid ||
          Object.entries(filters).some(([key, vals]) =>
            vals.some((v) => !page.facets[key]?.includes(v)),
          ))
      )
        throw new RangeError();
      const ids = id
        ? identifier.safeParse(id).success
          ? [id]
          : []
        : refs.length
          ? refs
          : (page?.ids.slice(0, limit) ?? []);
      const rows = ids.length
        ? await tx<
            Listing[]
          >`select id,version,title,company,description,requirements,benefits,mode,city,
 duration_weeks as "durationWeeks",pay_type as "payType",pay_min::text as "payMin",
 pay_max::text as "payMax",pay_period as "payPeriod",channel,published_at as "publishedAt",
 closes_at as "closesAt",expired,field,to_json(skills) as skills,apply_url,
 to_char(statement_timestamp() at time zone 'Asia/Jakarta','YYYY-MM-DD') as as_of
 from mk.published_catalog where id in ${tx(ids)}`
        : [];
      const index = new Map(rows.map((r) => [r.id, asJob(r)]));
      const items = ids.flatMap((key) => index.get(key.toLowerCase()) ?? []);
      return {
        items,
        persistent: true,
        total: page?.total ?? items.length,
        asOf: page?.asOf ?? items[0]?.live?.asOf,
        facets: page?.facets,
        nextCursor: page && page.ids.length > limit ? ids.at(-1) : null,
      };
    });
  } finally {
    await db.end({ timeout: 1 });
  }
}
export async function catalogPage(url: string, limit = 20, after?: string) {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    (after !== undefined && !identifier.safeParse(after).success)
  )
    throw new RangeError("Invalid catalog page");
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await sql.begin("isolation level repeatable read read only", async (tx) => {
      const cursor = after ? await tx`select id from mk.published_catalog where id=${after}` : null;
      if (cursor && !cursor.length) throw new RangeError("Stale catalog cursor");
      const rows =
        await tx`select id,version,title,company,description,requirements,benefits,mode,city,
 duration_weeks as "durationWeeks",pay_type as "payType",pay_min::text as "payMin",
 pay_max::text as "payMax",pay_period as "payPeriod",channel,published_at as "publishedAt",
 closes_at as "closesAt",source_zone as "sourceZone","precision",expired
 from mk.published_catalog
 ${after ? tx`where (expired, -extract(epoch from published_at), id) > (select expired, -extract(epoch from published_at), id from mk.published_catalog where id=${after})` : tx``}
 order by expired,published_at desc,id limit ${limit + 1}`;
      const items = rows.slice(0, limit);
      return { items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}
