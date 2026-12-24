import { csvCell } from "@mk/contracts/csv";
import { type Stage, stages } from "@mk/contracts/tracker";
import type postgres from "postgres";

type Application = {
  id: string;
  title: string;
  company: string;
  kind: string;
  status: Stage;
  submittedAt: Date | null;
  closesAt: Date | null;
  archivedAt: Date | null;
};

export async function exportAccount(
  tx: postgres.TransactionSql,
  owner: string,
  format: "csv" | "json",
) {
  const applications = await tx<
    Application[]
  >`select id,title_snapshot as title,company_snapshot as company,kind,status,
    submitted_at as "submittedAt",closes_at as "closesAt",archived_at as "archivedAt"
    from mk.applications where owner_id=${owner} order by created_at,id`;
  if (format === "csv") {
    const rows = [
      [
        "Posisi",
        "Perusahaan",
        "Jenis",
        "Tahap",
        "Dilamar (UTC)",
        "Tenggat (UTC)",
        "Diarsipkan (UTC)",
      ],
      ...applications.map((a) => [
        a.title,
        a.company,
        a.kind === "internal" ? "Internal" : "Eksternal",
        stages[a.status],
        a.submittedAt?.toISOString() ?? "",
        a.closesAt?.toISOString() ?? "",
        a.archivedAt?.toISOString() ?? "",
      ]),
    ];
    return {
      format,
      content: `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`,
    };
  }
  // Explicit projections exclude provider identities, object keys and other people's data.
  const [profile] =
    await tx`select display_name as "displayName",timezone,locale from mk.users where id=${owner}`;
  if (!profile) throw Error("Profile unavailable");
  const bookmarks =
    await tx`select listing_id as "listingId",created_at as "createdAt" from mk.bookmarks where user_id=${owner}`;
  const history =
    await tx`select e.application_id as "applicationId",e.seq,e.to_status as status,e.origin,e.occurred_at as "occurredAt"
    from mk.status_events e join mk.applications a on a.id=e.application_id where a.owner_id=${owner} order by e.application_id,e.seq`;
  const notes =
    await tx`select application_id as "applicationId",body,updated_at as "updatedAt" from mk.notes where owner_id=${owner}`;
  const reminders =
    await tx`select application_id as "applicationId",listing_id as "listingId",kind,due_at as "dueAt",zone,state from mk.reminders where owner_id=${owner}`;
  const notifications =
    await tx`select type,created_at as "createdAt",read_at as "readAt" from mk.notifications where user_id=${owner}`;
  const documents =
    await tx`select d.kind,v.revision,v.byte_size as size,v.scan_state as state,v.created_at as "createdAt"
    from mk.document_versions v join mk.documents d on v.document_id=d.id where v.owner_id=${owner} and d.owner_id=${owner} and v.purged_at is null`;
  return {
    format,
    content: JSON.stringify({
      schema: 1,
      profile,
      bookmarks,
      applications,
      history,
      notes,
      reminders,
      notifications,
      documents,
    }),
  };
}
