import { identifier } from "@mk/contracts/personal";
import postgres from "postgres";

// Read-only adapter for integration and staging. Keep the browser snapshot independent.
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
