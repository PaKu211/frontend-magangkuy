import type { PersonalOp } from "@mk/contracts/personal";
import {
  normalizeExternal as normalize,
  externalSourceKey as sourceKey,
} from "@mk/contracts/tracker";
import postgres from "postgres";
import type { Identity } from "./session";

export class PersonalError extends Error {
  constructor(
    readonly status: 403 | 404 | 409 | 412 | 422,
    code: string,
  ) {
    super(code);
  }
}
function missing(): never {
  throw new PersonalError(404, "NOT_FOUND");
}
function stale(): never {
  throw new PersonalError(412, "VERSION_CONFLICT");
}
type Tx = postgres.TransactionSql;
type Receipt = { id: string; version: number };
type Output = { version?: number; body?: Record<string, unknown>; location?: string };
function pageOf(rows: { id: string }[], limit: number) {
  const items = rows.slice(0, limit);
  return { body: { items, nextCursor: rows.length > limit ? items.at(-1)?.id : null } };
}

async function post(
  tx: Tx,
  owner: string,
  op: Extract<PersonalOp, { key: string }>,
): Promise<Output> {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(op))),
  );
  const [previous] = await tx<
    Receipt[]
  >`select resource as id,revision as version from mk.personal_replay(${op.type},${op.key},${digest})`;
  let receipt = previous;
  if (!receipt) {
    if (op.type === "external") {
      const d = op.data;
      if (!d.confirmDuplicate) {
        const existing = await tx<
          { title: string; company: string; source: string | null }[]
        >`select title_snapshot as title,company_snapshot as company,source_url as source from mk.applications where owner_id=${owner} and kind='external'`;
        const link = sourceKey(d.sourceUrl ?? "");
        if (
          existing.some(
            (r) =>
              (normalize(r.title) === normalize(d.title) &&
                normalize(r.company) === normalize(d.company)) ||
              (link && link === sourceKey(r.source ?? "")),
          )
        )
          throw new PersonalError(409, "POSSIBLE_DUPLICATE");
      }
      await tx`select set_config('app.external_at',${d.submittedAt ?? ""},true)`;
      [receipt] = await tx<
        Receipt[]
      >`insert into mk.applications(owner_id,kind,title_snapshot,company_snapshot,source_url,status,submitted_at,closes_at,source_zone,deadline_precision)
 values(${owner},'external',${d.title},${d.company},${d.sourceUrl ?? null},${d.status},${d.submittedAt ?? null},${d.closesAt ?? null},${d.sourceZone},${d.closesAt ? d.precision : null}) returning id,version`;
    } else if (op.type === "note") {
      [receipt] = await tx<Receipt[]>`insert into mk.notes(owner_id,application_id,body)
 select ${owner},id,${op.body} from mk.applications where id=${op.id} and owner_id=${owner} returning id,version`;
    } else {
      const [row] =
        await tx`select version from mk.applications where id=${op.id} and owner_id=${owner} and kind='external' for update`;
      if (!row) missing();
      if (row.version !== op.version) stale();
      await tx`select set_config('app.external_at',${op.data.occurredAt ?? ""},true)`;
      const [updated] =
        await tx`select mk.advance(${op.id},${op.version},${op.data.toStatus}) as version`;
      if (updated) receipt = { id: op.id, version: updated.version };
    }
    if (!receipt) missing();
    await tx`select mk.personal_complete(${op.type},${op.key},${receipt.id},${receipt.version})`;
  }
  const { id, version } = receipt;
  if (op.type === "stage")
    return { version, body: { data: { id, status: op.data.toStatus }, version } };
  if (op.type === "note")
    return { version, body: { data: { id }, version }, location: `/api/v1/notes/${id}` };
  return {
    version,
    location: `/api/v1/applications/${id}`,
    body: {
      data: {
        id,
        kind: "external",
        status: op.data.status,
        submittedAt: op.data.submittedAt ? new Date(op.data.submittedAt).toISOString() : null,
      },
      version,
    },
  };
}

async function run(tx: Tx, owner: string, op: PersonalOp): Promise<Output> {
  if ("key" in op) return post(tx, owner, op);
  switch (op.type) {
    case "bookmarks": {
      const { limit, cursor } = op.page;
      const rows = await tx<
        { id: string }[]
      >`select listing_id as id,created_at as "createdAt" from mk.bookmarks where user_id=${owner}
 ${cursor ? tx`and listing_id>${cursor}` : tx``} order by listing_id limit ${limit + 1}`;
      return pageOf(rows, limit);
    }
    case "save": {
      const [row] =
        await tx`select id from mk.listings where id=${op.id} and state='published' and published_at<=statement_timestamp()`;
      if (!row) missing();
      await tx`insert into mk.bookmarks(user_id,listing_id) values(${owner},${op.id}) on conflict do nothing`;
      return {};
    }
    case "remove":
      await tx`delete from mk.bookmarks where user_id=${owner} and listing_id=${op.id}`;
      return {};
    case "list": {
      const { cursor, limit, kind, archived, status } = op.page;
      const rows = await tx<
        { id: string }[]
      >`select id,kind,title_snapshot as title,company_snapshot as company,status,
 submitted_at as "submittedAt",closes_at as "closesAt",archived_at as "archivedAt",version
 from mk.applications where owner_id=${owner}
 ${cursor ? tx`and id>${cursor}` : tx``}
 ${kind ? tx`and kind=${kind}` : tx``}
 ${status ? tx`and status=${status}` : tx``}
 ${archived ? tx`and (archived_at is not null)=${archived === "true"}` : tx``}
 order by id limit ${limit + 1}`;
      return pageOf(rows, limit);
    }
    case "detail":
    case "history": {
      const [data] =
        await tx`select id,kind,listing_id as "listingId",title_snapshot as title,company_snapshot as company,
 source_url as "sourceUrl",source_zone as "sourceZone",deadline_precision as precision,status,
 submitted_at as "submittedAt",closes_at as "closesAt",archived_at as "archivedAt",version
 from mk.applications where id=${op.id} and owner_id=${owner} for share`;
      if (!data) missing();
      if (op.type === "history") {
        const items =
          await tx`select seq,from_status as "fromStatus",to_status as "toStatus",origin,occurred_at as "occurredAt"
 from mk.status_events where application_id=${op.id} order by seq`;
        return { body: { items }, version: data.version };
      }
      const notes = await tx`select id,body,version,updated_at as "updatedAt" from mk.notes
 where application_id=${op.id} and owner_id=${owner} order by created_at,id`;
      return { body: { data: { ...data, notes }, version: data.version }, version: data.version };
    }
    case "archive": {
      const [row] =
        await tx`select version from mk.applications where id=${op.id} and owner_id=${owner} for update`;
      if (!row) missing();
      if (row.version !== op.version) stale();
      const [data] =
        await tx`update mk.applications set archived_at=case when ${op.archived} then now() else null end
 where id=${op.id} and owner_id=${owner} returning id,archived_at as "archivedAt",version`;
      if (!data) missing();
      return { body: { data, version: data.version }, version: data.version };
    }
    case "editNote":
    case "deleteNote": {
      const [row] =
        await tx`select version from mk.notes where id=${op.id} and owner_id=${owner} for update`;
      if (!row) missing();
      if (row.version !== op.version) stale();
      if (op.type === "deleteNote") {
        await tx`delete from mk.notes where id=${op.id} and owner_id=${owner}`;
        return {};
      }
      const [data] =
        await tx`update mk.notes set body=${op.body} where id=${op.id} and owner_id=${owner} returning id,body,version`;
      if (!data) missing();
      return { body: { data, version: data.version }, version: data.version };
    }
  }
}

export async function personalStore(
  url: string,
  identity: Identity,
  op: PersonalOp,
): Promise<Output> {
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await sql.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user) throw new PersonalError(403, "FORBIDDEN");
      await tx`select set_config('app.user_id',${user.id}::text,true)`;
      const [actor] = await tx`select mk.actor() as id`;
      if (!actor?.id) throw new PersonalError(403, "FORBIDDEN");
      return run(tx, actor.id, op);
    });
  } catch (e) {
    if (e instanceof postgres.PostgresError) {
      if (e.code === "23505") throw new PersonalError(409, "KEY_CONFLICT");
      if (e.code === "23514") throw new PersonalError(409, "INVALID_TRANSITION");
      if (e.code === "22007") throw new PersonalError(422, "INVALID_TIME");
      if (e.code === "P0002") missing();
      if (e.code === "40001") stale();
    }
    throw e;
  } finally {
    await sql.end({ timeout: 1 });
  }
}
