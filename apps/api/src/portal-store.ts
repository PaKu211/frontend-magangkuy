import { Denied } from "@mk/contracts/partner";
import { identifier } from "@mk/contracts/personal";
import postgres from "postgres";
import type { Identity } from "./session";

export async function portalRead(
  url: string,
  identity: Identity,
  mode: "staffing" | "candidates" | "assigned",
  id: string,
) {
  if (mode === "staffing" && identity.mfa !== true) throw new Denied("Forbidden");
  if (mode !== "assigned" && !identifier.safeParse(id).success) throw new Denied("Invalid", 422);
  const db = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await db.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true),set_config('app.mfa',${identity.mfa === true ? "true" : "false"},true)`;
      if (mode === "staffing") {
        const [row] = await tx`select mk.staffing(${id}) as staffing`;
        return { staffing: row?.staffing };
      }
      if (mode === "assigned") {
        const items =
          await tx`select id,title,state,version from mk.listings where mk.recruits(id) and state in ('published','closed') order by title,id`;
        return { items };
      }
      const [row] =
        await tx`select (select coalesce(json_agg(c),'[]') from mk.candidate_list(l.id) c) as items from mk.listings l where l.id=${id} and l.state in ('published','closed') and mk.recruits(l.id)`;
      if (!row) throw new Denied("Missing", 404);
      return { items: row.items };
    });
  } catch (e) {
    if (e instanceof postgres.PostgresError && e.code === "42501") throw new Denied("Forbidden");
    throw e;
  } finally {
    await db.end({ timeout: 1 });
  }
}

export async function portalWrite(
  url: string,
  identity: Identity,
  op: Extract<import("@mk/contracts/partner").Operation, { type: "apply" | "move" }>,
) {
  const target = op.type === "apply" ? op.listingId : op.id;
  const files = op.type === "apply" ? op.documentVersionIds : [];
  if (![target, ...files].every((x) => identifier.safeParse(x).success))
    throw new Denied("Invalid", 422);
  const db = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await db.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true)`;
      const [row] = await tx<
        { id: string; version: number }[]
      >`select * from mk.internal_request(${op.key},${target},${op.version},${op.type === "apply" ? op.consentVersion : null},ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(files)}::text::jsonb)::uuid),${op.type === "move" ? op.toStatus : null})`;
      if (!row) throw Error("Missing receipt");
      return row;
    });
  } catch (e) {
    if (e instanceof postgres.PostgresError) {
      if (e.code === "42501") throw new Denied("Forbidden");
      if (e.code === "P0002") throw new Denied("Missing", 404);
      if (e.code === "23505" || e.code === "23514") throw new Denied("Conflict", 409);
      if (e.code === "40001") throw new Denied("Stale", 412);
    }
    throw e;
  } finally {
    await db.end({ timeout: 1 });
  }
}
