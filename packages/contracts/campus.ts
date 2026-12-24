import { type Actor, Denied, execute, type Workspace } from "@mk/contracts/partner";
import { z } from "zod";

export type Report = {
  id: string;
  listing: string;
  reporter: string;
  campus: string;
  category: string;
  detail: string;
  state: "open" | "resolved";
  version: number;
};
export type Audit = {
  actor: string;
  campus: string;
  target: string;
  action: string;
  outcome: string;
  recruiterName?: string;
  reason: string;
  at: string;
};
type Member = {
  id: string;
  user: string;
  campus: string;
  state: "active" | "suspended";
  version: number;
};
export type CampusWorkspace = Workspace & {
  members?: Member[];
  reports?: Report[];
  campusAudit?: Audit[];
};
export const categories = [
  "Informasi tidak akurat",
  "Permintaan pembayaran",
  "Identitas mencurigakan",
  "Lainnya",
] as const;
function requireAccess(
  ok: unknown,
  message = "Akses tidak tersedia.",
  status: 403 | 404 | 409 | 412 | 422 = 403,
): asserts ok {
  if (!ok) throw new Denied(message, status);
}
function moderator(a: Actor) {
  requireAccess(a.role === "moderator" && a.mfa === true && a.id && a.campus);
}
export function campusView(w: CampusWorkspace, a: Actor, range?: { from: number; until: number }) {
  moderator(a);
  requireAccess(
    !w.members?.some((m) => m.campus === a.campus && m.user === a.id && m.state !== "active"),
  );
  const members = a.campusAdmin
    ? (w.members ?? []).filter((m) => m.campus === a.campus && m.user !== a.id)
    : [];
  const orgs = w.orgs.filter((o) => o.campus === a.campus && !a.memberships.includes(o.id));
  const positions = w.positions
    .filter((p) => p.state !== "draft" && orgs.some((o) => o.id === p.org))
    .map(({ assigned: _assigned, ...p }) => p);
  const reports = (w.reports ?? [])
    .filter(
      (r) =>
        r.campus === a.campus &&
        w.positions.some((p) => p.id === r.listing && orgs.some((o) => o.id === p.org)),
    )
    .map(({ reporter: _reporter, ...r }) => r);
  const count = new Set(
    w.submissions
      .filter(
        (s) =>
          positions.some((p) => p.id === s.listing) &&
          (!range ||
            s.history.some(
              (h) =>
                h.stage === "submitted" &&
                Date.parse(h.at) >= range.from &&
                Date.parse(h.at) < range.until,
            )),
      )
      .map((s) => s.owner),
  ).size;
  const audit = (w.campusAudit ?? []).filter(
    (r) =>
      r.campus === a.campus &&
      (r.action === "member"
        ? members.some((m) => m.id === r.target)
        : r.action === "verify"
          ? orgs.some((o) => o.id === r.target)
          : r.action === "resolve"
            ? reports.some((t) => t.id === r.target)
            : positions.some((p) => p.id === r.target)),
  );
  const staffing = a.campusAdmin
    ? w.positions
        .filter(
          (p) =>
            orgs.some((o) => o.id === p.org && o.status === "verified") &&
            p.state !== "draft" &&
            (p.state === "published" || p.assigned.length > 0),
        )
        .map((p) => ({
          id: p.id,
          title: p.title,
          org: p.org,
          state: p.state,
          version: p.version,
          team: (w.recruiters ?? [])
            .filter(
              (r) =>
                r.org === p.org && r.user !== a.id && (r.active || p.assigned.includes(r.user)),
            )
            .map((r) => ({
              id: r.id,
              name: r.name,
              enabled: p.assigned.includes(r.user),
              active: r.active,
            })),
        }))
    : [];
  return {
    staffing,
    members,
    orgs,
    positions,
    reports,
    participantCount: count >= 5 ? count : null,
    audit,
  };
}
const base = { id: z.string().trim().min(1), reason: z.string().trim().min(1).max(600) };
const version = z.number().int().positive();
export const action = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("assignment"),
    version,
    membershipId: z.string().min(1),
    grant: z.boolean(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("review"),
    version,
    decision: z.enum(["published", "returned"]),
  }),
  z.strictObject({
    ...base,
    type: z.literal("verify"),
    expected: z.enum(["verified", "unverified", "suspended"]),
    status: z.enum(["verified", "suspended"]),
  }),
  z.strictObject({
    ...base,
    type: z.literal("member"),
    version,
    state: z.enum(["active", "suspended"]),
  }),
  z.strictObject({ ...base, type: z.literal("close"), version }),
  z.strictObject({ ...base, type: z.literal("resolve"), version }),
]);
export type CampusAction = z.infer<typeof action>;
export function moderate(
  original: CampusWorkspace,
  a: Actor,
  op: CampusAction,
  now = Date.now(),
): CampusWorkspace {
  const view = campusView(original, a);
  requireAccess(action.safeParse(op).success, "Periksa keputusan dan alasan.", 422);
  const reason = op.reason.trim();
  requireAccess(
    reason.length > 0 && reason.length <= 600,
    "Alasan wajib, maksimal 600 karakter.",
    422,
  );
  let w = structuredClone(original);
  let recruiterName: string | undefined;
  if (op.type === "assignment") {
    const p = w.positions.find((x) => x.id === op.id);
    const r = w.recruiters?.find((x) => x.id === op.membershipId);
    requireAccess(
      a.campusAdmin &&
        p &&
        r &&
        r.org === p.org &&
        r.user !== a.id &&
        view.staffing.some((x) => x.id === p.id),
    );
    requireAccess(p.version === op.version, "Penugasan berubah. Muat ulang halaman.", 412);
    requireAccess(p.assigned.includes(r.user) !== op.grant, "Penugasan sudah sesuai.", 409);
    if (op.grant) {
      requireAccess(r.active && p.state === "published");
      p.assigned.push(r.user);
    } else p.assigned = p.assigned.filter((id) => id !== r.user);
    p.version++;
    recruiterName = r.name;
  } else if (op.type === "member") {
    const m = w.members?.find((x) => x.id === op.id && view.members.some((v) => v.id === x.id));
    requireAccess(m);
    requireAccess(m.version === op.version, "Versi berubah.", 412);
    requireAccess(m.state !== op.state, "Tidak ada perubahan.", 409);
    m.state = op.state;
    m.version++;
  } else if (op.type === "verify") {
    requireAccess(a.campusAdmin);
    const org = w.orgs.find((o) => o.id === op.id && view.orgs.some((v) => v.id === o.id));
    requireAccess(org);
    requireAccess(org.status === op.expected, "Status berubah. Muat ulang.", 412);
    requireAccess(org.status !== op.status, "Tidak ada perubahan.", 409);
    org.status = op.status;
    if (op.status === "suspended")
      for (const p of w.positions.filter(
        (p) => p.org === org.id && p.state !== "closed" && p.state !== "draft",
      )) {
        p.assigned = [];
        p.state = "closed";
        p.reason = reason;
        p.version++;
      }
  } else if (op.type === "resolve") {
    const report = w.reports?.find(
      (r) => r.id === op.id && view.reports.some((v) => v.id === r.id),
    );
    requireAccess(report);
    requireAccess(report.version === op.version, "Versi berubah.", 412);
    requireAccess(report.state === "open", "Laporan sudah selesai.", 409);
    report.state = "resolved";
    report.version++;
  } else {
    const p = w.positions.find((p) => p.id === op.id && view.positions.some((v) => v.id === p.id));
    requireAccess(p);
    requireAccess(p.version === op.version, "Versi berubah.", 412);
    if (op.type === "review") {
      w = execute(w, a, { ...op, reason, key: crypto.randomUUID() }, now)
        .workspace as CampusWorkspace;
    } else {
      requireAccess(p.state !== "closed", "Lowongan sudah ditutup.", 409);
      p.state = "closed";
      p.reason = reason;
      p.version++;
    }
  }
  w.campusAudit ??= [];
  w.campusAudit.push({
    actor: a.id,
    campus: a.campus,
    target: op.id,
    action: op.type,
    ...(recruiterName ? { recruiterName } : {}),
    outcome:
      op.type === "assignment"
        ? op.grant
          ? "granted"
          : "revoked"
        : op.type === "member"
          ? op.state
          : op.type === "review"
            ? op.decision
            : op.type === "verify"
              ? op.status
              : op.type === "resolve"
                ? "resolved"
                : "closed",
    reason,
    at: new Date(now).toISOString(),
  });
  return w;
}
export function reportListing(
  original: CampusWorkspace,
  a: Actor,
  listing: string,
  category: string,
  detail: string,
): CampusWorkspace {
  requireAccess(a.role === "student" && a.id && a.campus);
  const p = original.positions.find((p) => p.id === listing && p.state === "published");
  requireAccess(
    p &&
      original.orgs.some((o) => o.id === p.org && o.campus === a.campus && o.status === "verified"),
    "Lowongan tidak tersedia.",
    404,
  );
  requireAccess(
    categories.some((c) => c === category) &&
      typeof detail === "string" &&
      detail.trim().length > 0 &&
      detail.length <= 1000,
    "Periksa laporan.",
    422,
  );
  requireAccess(
    !(original.reports ?? []).some((r) => r.reporter === a.id && r.listing === listing),
    "Laporan sudah tercatat.",
    409,
  );
  const w = structuredClone(original);
  w.reports ??= [];
  w.reports.push({
    id: crypto.randomUUID(),
    listing,
    reporter: a.id,
    campus: a.campus,
    category,
    detail: detail.trim(),
    state: "open",
    version: 1,
  });
  return w;
}

export const complaint = z.strictObject({
  category: z.enum(categories),
  details: z.string().trim().min(1).max(1000),
});
export const period = z
  .strictObject({ from: z.iso.date(), to: z.iso.date() })
  .refine((v) => v.from <= v.to);

export const reportQueue = z.object({
  reports: z.array(
    z.object({
      id: z.uuid(),
      listingId: z.uuid(),
      category: z.string(),
      details: z.string().nullable(),
      state: z.enum(["open", "investigating"]),
      version,
    }),
  ),
});

export const campusSummary = z.strictObject({
  participantCount: z.number().int().min(5).nullable(),
});
