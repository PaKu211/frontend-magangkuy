import {
  Denied,
  type DraftChange,
  draftWorkspace,
  portalReceipt,
  reviewQueue,
} from "@mk/contracts/partner";
import { identifier } from "@mk/contracts/personal";
import postgres from "postgres";
import { connectDatabase, type DatabaseTarget } from "./database";
import type { Identity } from "./session";

export async function portalRead(
  url: DatabaseTarget,
  identity: Identity,
  mode: "staffing" | "candidates" | "assigned" | "queue" | "summary" | "drafts" | "reviews",
  id: string,
  range?: { from: string; to: string },
) {
  const company = mode === "drafts" || mode === "assigned" || mode === "candidates";
  if (!identity.mfa || identity.role !== (company ? "company" : "campus_admin"))
    throw new Denied("Forbidden");
  if (mode !== "assigned" && mode !== "drafts" && !identifier.safeParse(id).success)
    throw new Denied("Invalid", 422);
  const { db, close } = connectDatabase(url);
  try {
    return await db.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true),set_config('app.mfa',${identity.mfa === true ? "true" : "false"},true)`;
      if (company) {
        const [member] =
          await tx`select m.id from mk.memberships m join mk.organizations o on o.id=m.org_id
          where m.user_id=mk.actor() and m.role='recruiter' and m.state='active' and o.state='active' limit 1`;
        if (!member) throw new Denied("Forbidden");
      }
      if (mode === "drafts" || mode === "reviews") {
        await tx`select set_config('app.role',${identity.role ?? ""},true)`;
        if (mode === "drafts") {
          const [row] = await tx`select mk.partner_workspace() as workspace`;
          if (!row?.workspace) throw new Denied("Forbidden");
          return draftWorkspace.parse(row.workspace);
        }
        const [member] =
          await tx`select m.id from mk.memberships m join mk.organizations o on o.id=m.org_id where m.user_id=mk.actor() and m.org_id=${id} and m.role='campus_admin' and m.state='active' and o.state='active'`;
        if (!member) throw new Denied("Forbidden");
        const [row] = await tx`select mk.pending_listings(${id}) as items`;
        return { items: reviewQueue.parse(row?.items) };
      }
      if (mode === "summary") {
        if (!range) throw new Denied("Invalid", 422);
        await tx`select set_config('app.role','campus_admin',true)`;
        const [row] =
          await tx`select mk.campus_participants(${id},${range.from},${range.to}) as count`;
        return { participantCount: row?.count ?? null };
      }
      if (mode === "queue") {
        const [member] =
          await tx`select m.id from mk.memberships m join mk.organizations o on o.id=m.org_id
          where m.user_id=mk.actor() and m.org_id=${id} and m.role='campus_admin' and m.state='active' and o.state='active'`;
        if (!member) throw new Denied("Forbidden");
        const reports =
          await tx`select id,listing_id as "listingId",category,details,state,version from mk.report_queue(${id}) where state in ('open','investigating') order by id`;
        return { reports };
      }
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
    await close();
  }
}

export async function portalWrite(
  url: DatabaseTarget,
  identity: Identity,
  op:
    | DraftChange
    | Extract<import("@mk/contracts/partner").Operation, { type: "apply" | "move" }>
    | { type: "report"; id: string; category: string; details: string }
    | { type: "resolve"; id: string; version: number; reason: string },
) {
  const target = op.type === "apply" ? op.listingId : op.type === "create" ? op.org : op.id;
  if ("campus" in op && !identifier.safeParse(op.campus).success) throw new Denied("Invalid", 422);
  const files = op.type === "apply" ? op.documentVersionIds : [];
  if (![target, ...files].every((x) => identifier.safeParse(x).success))
    throw new Denied("Invalid", 422);
  const { db, close } = connectDatabase(url);
  try {
    return await db.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true)`;
      if (
        op.type === "create" ||
        op.type === "edit" ||
        op.type === "submit" ||
        op.type === "review"
      ) {
        if (
          op.type === "review"
            ? identity.role !== "campus_admin" || !identity.mfa
            : identity.role !== "company" || !identity.mfa
        )
          throw new Denied("Forbidden");
        await tx`select set_config('app.role',${identity.role ?? ""},true),set_config('app.mfa',${String(identity.mfa === true)},true)`;
        const [receipt] =
          await tx`select * from mk.partner_change(${JSON.stringify(op)}::text::jsonb)`;
        return portalReceipt.parse(receipt);
      }
      if (op.type === "report") {
        if (identity.role !== "student") throw new Denied("Forbidden");
        const [receipt] = await tx`insert into mk.reports(listing_id,reporter_id,category,details)
          select id,mk.actor(),${op.category},${op.details} from mk.published_catalog where id=${op.id} returning id`;
        if (!receipt) throw new Denied("Missing", 404);
        return { id: receipt.id };
      }
      if (op.type === "resolve") {
        if (identity.role !== "campus_admin" || !identity.mfa) throw new Denied("Forbidden");
        await tx`select set_config('app.mfa','true',true),set_config('app.role','campus_admin',true)`;
        await tx`select mk.resolve_report(${op.id},${op.version},${op.reason})`;
        return { id: op.id, status: "resolved" };
      }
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
    await close();
  }
}
