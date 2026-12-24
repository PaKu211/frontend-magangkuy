import { accountDashboard } from "@mk/contracts/dashboard";
import type { PersonalOp } from "@mk/contracts/personal";
import {
  normalizeExternal as normalize,
  externalSourceKey as sourceKey,
} from "@mk/contracts/tracker";
import postgres from "postgres";
import { exportAccount } from "./privacy-export";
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
type Output = {
  file?: { format: "json" | "csv"; content: string };
  version?: number;
  body?: Record<string, unknown>;
  location?: string;
};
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
    case "privacyList":
    case "privacyStatus":
    case "privacyRequest":
    case "privacyDownload": {
      let id = "id" in op ? op.id : null;
      if (op.type === "privacyRequest") {
        const [row] =
          await tx`select mk.request_privacy(${op.data.kind},${op.data.kind === "export" ? op.data.format : null},${op.requestKey}) as id`;
        if (!row?.id) missing();
        id = row.id;
      }
      // The role has column grants only. Owner scoping here is enforced by my_privacy RLS.
      const rows =
        await tx`select id,kind,state,export_format as format,requested_at as "requestedAt",
        case when kind='export' and export_format is not null then completed_at+interval '10 minutes' end as "expiresAt"
        from mk.privacy_requests where (${id}::uuid is null or id=${id})
        order by (kind='erase' and state in ('pending','processing')) desc,requested_at desc,id desc limit 20`;
      if (op.type === "privacyList") return { body: { items: rows } };
      const receipt = rows[0];
      if (!receipt) missing();
      if (op.type === "privacyDownload") {
        if (
          receipt.kind !== "export" ||
          receipt.state !== "completed" ||
          !receipt.expiresAt ||
          receipt.expiresAt.getTime() <= Date.now() ||
          !["csv", "json"].includes(receipt.format)
        )
          missing();
        return { file: await exportAccount(tx, owner, receipt.format) };
      }
      return {
        body: { data: receipt },
        ...(op.type === "privacyRequest"
          ? { location: `/api/v1/me/privacy-requests/${receipt.id}` }
          : {}),
      };
    }
    case "schedule":
    case "reschedule": {
      const d = op.data;
      if (op.type === "reschedule") {
        const deleted =
          await tx`delete from mk.reminders where id=${op.id} and owner_id=${owner} and state='scheduled' and channel='in_app' returning id`;
        if (!deleted.length) missing();
      }
      const [row] =
        await tx`insert into mk.reminders(owner_id,application_id,listing_id,kind,due_at,zone)
        select ${owner},${d.applicationId ?? null},${d.listingId ?? null},${d.kind},${d.dueAt},${d.zone}
        where ${d.dueAt}::timestamptz>statement_timestamp() and (
          exists(select from mk.applications where id=${d.applicationId ?? null} and owner_id=${owner} and archived_at is null
            and status not in ('accepted','declined','rejected','withdrawn')
            and (${d.kind}::text<>'apply' or (status='preparing' and (closes_at is null or closes_at>${d.dueAt}))))
          or exists(select from mk.bookmarks b join mk.published_catalog c on c.id=b.listing_id
            where b.user_id=${owner} and b.listing_id=${d.listingId ?? null} and (c.closes_at is null or c.closes_at>${d.dueAt})
            and not exists(select from mk.applications a where a.owner_id=${owner} and a.listing_id=c.id)))
        returning id`;
      if (!row) missing();
      return {
        body: { id: row.id },
        ...(op.type === "schedule" ? { location: `/api/v1/reminders/${row.id}` } : {}),
      };
    }
    case "cancelReminder": {
      const result =
        await tx`delete from mk.reminders where id=${op.id} and owner_id=${owner} and state='scheduled' and channel='in_app' returning id`;
      if (!result.length) missing();
      return {};
    }
    case "markRead": {
      const [item] =
        await tx`select read_at from mk.notifications where id=${op.id} and user_id=${owner} and event_key like 'reminder:%' for update`;
      if (!item) missing();
      if (!item.read_at)
        await tx`update mk.notifications set read_at=now() where id=${op.id} and user_id=${owner} and read_at is null`;
      return {};
    }
    case "inbox": {
      await tx`select mk.deliver_reminders()`;
      const scheduled =
        await tx`select id,kind,due_at as "dueAt",coalesce(application_id,listing_id) as target from mk.reminders where owner_id=${owner} and state='scheduled' and channel='in_app' order by due_at,id`;
      const notifications =
        await tx`select id,type as kind,created_at as "createdAt",read_at as "readAt",resource_id as target from mk.notifications where user_id=${owner} and event_key like 'reminder:%' order by created_at desc,id desc`;
      return { body: { scheduled, notifications } };
    }
    case "dashboard": {
      // A single snapshot prevents counts and tasks from disagreeing during a concurrent update.
      const [summary] = await tx`with owned as (
        select id,listing_id,title_snapshot as title,company_snapshot as company,status,closes_at,archived_at
        from mk.applications where owner_id=${owner}
      ), visible as (select * from owned where archived_at is null),
      sent as (select status from visible v where exists (
        select from mk.status_events e where e.application_id=v.id and e.to_status='submitted'
      )), saved as (select listing_id from mk.bookmarks where user_id=${owner}),
      deadlines as (
        select id,title,company,closes_at,true as tracked from visible where status='preparing'
        union all
        select c.id,c.title,c.company,c.closes_at,false from saved s join mk.published_catalog c on c.id=s.listing_id
        where not exists (select from owned a where a.listing_id=s.listing_id)
      ), tasks as (
        select id,title,company,tracked,((closes_at-interval '1 millisecond') at time zone 'Asia/Jakarta')::date as deadline
        from deadlines where closes_at is not null
      ), clock as (select (statement_timestamp() at time zone 'Asia/Jakarta')::date as today)
      select today::text as "todayDate",not exists(select from visible) and not exists(select from saved) as empty,
        json_build_object('bookmarks',(select count(*) from saved),'submitted',(select count(*) from sent),
          'active',(select count(*) from sent where status in ('submitted','screening','test','interview','offered'))) as counts,
        (select coalesce(json_agg(t order by deadline,title,id),'[]') from tasks t where deadline<=today+7) as tasks,
        (select coalesce(json_agg(r),'[]') from (
          select v.id,v.title,e.to_status as stage,e.occurred_at as at from visible v
          join mk.status_events e on e.application_id=v.id order by e.occurred_at desc,e.seq desc,v.id limit 4
        ) r) as recent from clock`;
      if (!summary) throw Error("dashboard unavailable");
      const tasks: { deadline: string }[] = summary.tasks;
      return {
        body: accountDashboard.parse({
          ...summary,
          zone: "Asia/Jakarta",
          overdue: tasks.filter((t) => t.deadline < summary.todayDate),
          today: tasks.filter((t) => t.deadline === summary.todayDate),
          upcoming: tasks.filter((t) => t.deadline > summary.todayDate),
        }),
      };
    }
    case "bookmarks": {
      const { limit, cursor } = op.page;
      const rows = await tx<
        { id: string }[]
      >`select b.listing_id as id,b.created_at as "createdAt",c.title,c.company
 from mk.bookmarks b left join mk.published_catalog c on c.id=b.listing_id where b.user_id=${owner}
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
    return await sql.begin(
      op.type === "privacyDownload" ? "isolation level repeatable read" : "",
      async (tx) => {
        const [user] =
          await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
        if (!user) throw new PersonalError(403, "FORBIDDEN");
        await tx`select set_config('app.user_id',${user.id}::text,true)`;
        const [actor] = await tx`select mk.actor() as id`;
        if (!actor?.id) throw new PersonalError(403, "FORBIDDEN");
        if (op.type === "privacyRequest" || op.type === "privacyDownload") {
          if (!identity.reverified) throw new PersonalError(403, "REVERIFICATION_REQUIRED");
          await tx`select set_config('app.reverified','true',true)`;
        }
        return run(tx, actor.id, op);
      },
    );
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
