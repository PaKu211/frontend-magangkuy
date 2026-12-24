import { type Pin, pin, type Version } from "@mk/contracts/documents";
import { type Stage, transitions } from "@mk/contracts/tracker";
import { z } from "zod";

export const states = {
  draft: "Draf",
  pending: "Dalam tinjauan",
  published: "Terbit",
  returned: "Perlu revisi",
  closed: "Ditutup",
};
export const modes = ["Hybrid", "Di kantor", "Jarak jauh"] as const;
const required = z.string().trim().min(1);
export const content = z.strictObject({
  title: required.max(140),
  city: required.max(100),
  mode: z.enum(modes),
  weeks: z.number().int().min(1).max(52),
  pay: required.max(100),
  description: required.max(2500),
  requirements: required.max(2000),
  deadline: z.iso.date(),
});
export type Content = z.infer<typeof content>;
export type Org = {
  id: string;
  name: string;
  sector: string;
  city: string;
  about: string;
  campus: string;
  status: "verified" | "suspended" | "unverified";
};
export type Position = Content & {
  id: string;
  org: string;
  version: number;
  state: keyof typeof states;
  reason: string;
  assigned: string[];
};
export type Event = { stage: Stage; at: string; by: "student" | "recruiter" };
export type Submission = {
  id: string;
  owner: string;
  name: string;
  program: string;
  listing: string;
  title: string;
  company: string;
  files: Pin[];
  consent: string;
  version: number;
  history: Event[];
};
export type Workspace = {
  recruiters?: { id: string; user: string; org: string; name: string; active: boolean }[];
  orgs: Org[];
  positions: Position[];
  submissions: Submission[];
  outbox: { key: string; recipient: string; channel: "in_app"; stage: Stage }[];
  reviews: {
    listing: string;
    version: number;
    decision: string;
    reason: string;
    actor: string;
    at: string;
  }[];
  receipts: { actor: string; key: string; payload: string; id: string; version: number }[];
};
export type Actor = {
  id: string;
  campus: string;
  memberships: string[];
  role: "partner" | "moderator" | "student";
  mfa?: boolean;
  campusAdmin?: boolean;
  profile?: { name: string; program: string };
  docs: Version[];
};
export const policy = "sim-1";
export const latest = (s: Submission) => s.history.at(-1)?.stage ?? "submitted";
export const closes = (p: Content) => Date.parse(`${p.deadline}T23:59:59.999+07:00`);
export const consent = z.strictObject({
  listingId: required,
  documentVersionIds: z.array(required).min(1).max(4),
  confirmed: z.literal(true),
  consentVersion: z.literal(policy),
});
export const change = z.strictObject({
  toStatus: z.enum([
    "screening",
    "test",
    "interview",
    "offered",
    "rejected",
    "withdrawn",
    "accepted",
    "declined",
  ]),
});
const version = z.number().int().positive();
const keyed = { key: z.uuid() };
export const operation = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("create"), org: required, data: content, ...keyed }),
  z.strictObject({ type: z.literal("edit"), id: required, version, data: content }),
  z.strictObject({ type: z.literal("submit"), id: required, version, ...keyed }),
  z.strictObject({
    type: z.literal("review"),
    id: required,
    version,
    decision: z.enum(["published", "returned"]),
    reason: z.string().trim().max(600),
    ...keyed,
  }),
  z.strictObject({ type: z.literal("apply"), version, ...consent.shape, ...keyed }),
  z.strictObject({ type: z.literal("move"), id: required, version, ...change.shape, ...keyed }),
]);
export type Operation = z.infer<typeof operation>;
export class Denied extends Error {
  readonly status: 403 | 404 | 409 | 412 | 422;
  constructor(message: string, status: Denied["status"] = 403) {
    super(message);
    this.status = status;
  }
}
function check(
  ok: unknown,
  reason = "Akses tidak tersedia.",
  status: 403 | 404 | 409 | 412 | 422 = 403,
): asserts ok {
  if (!ok) throw new Denied(reason, status);
}
export function organization(w: Workspace, a: Actor, id: string) {
  const org = w.orgs.find((o) => o.id === id && o.campus === a.campus);
  check(org && org.status === "verified", "Kemitraan tidak aktif.");
  return org;
}
export function hasAssignment(w: Workspace, a: Actor, p: Position) {
  return (
    a.role === "partner" &&
    a.memberships.includes(p.org) &&
    p.assigned.includes(a.id) &&
    !!w.recruiters?.some((r) => r.active && r.user === a.id && r.org === p.org) &&
    w.orgs.some((o) => o.id === p.org && o.campus === a.campus && o.status === "verified")
  );
}
function recruiter(w: Workspace, a: Actor, p: Position) {
  check(hasAssignment(w, a, p), "Penugasan tidak aktif.", 404);
  organization(w, a, p.org);
}
export function candidates(w: Workspace, a: Actor, id: string) {
  const p = w.positions.find((x) => x.id === id);
  check(p, "Posisi tidak tersedia.", 404);
  recruiter(w, a, p);
  return w.submissions
    .filter((s) => s.listing === id && latest(s) !== "withdrawn")
    .map((s) => ({
      id: s.id,
      name: s.name,
      program: s.program,
      version: s.version,
      stage: latest(s),
      files: s.files.map(({ id, kind, revision }) => ({ id, kind, revision })),
    }));
}
export function options(status: Stage, student: boolean) {
  return transitions[status].filter(
    (t) =>
      ["withdrawn", "accepted", "declined"].includes(t) === student &&
      t !== "preparing" &&
      t !== "submitted",
  ) as Extract<Operation, { type: "move" }>["toStatus"][];
}
// Called inside one serialized transaction with freshly resolved actor, documents and clock.
export function execute(original: Workspace, a: Actor, input: Operation, now = Date.now()) {
  const parsed = operation.safeParse(input);
  check(parsed.success, "Periksa data dan persetujuan.", 422);
  const op = parsed.data;
  const w = structuredClone(original);
  const at = new Date(now).toISOString();
  const key = "key" in op ? op.key : null;
  const payload = JSON.stringify(op);
  const receipt = w.receipts.find((r) => r.actor === a.id && r.key === key);
  function result(id: string, version: number) {
    if (key && !receipt) w.receipts.push({ key, actor: a.id, payload, id, version });
    return { workspace: w, id, version };
  }
  function replay() {
    if (!receipt) return;
    check(receipt.payload === payload, "Kunci sudah dipakai.", 409);
    return result(receipt.id, receipt.version);
  }
  function record(s: Submission, stage: Stage, by: Event["by"]) {
    s.history.push({ stage, at, by });
    s.version++;
    w.outbox.push({ key: `${s.id}-${s.version}`, channel: "in_app", recipient: s.owner, stage });
    return result(s.id, s.version);
  }
  if (op.type === "create") {
    check(a.role === "partner" && a.memberships.includes(op.org));
    organization(w, a, op.org);
    const old = replay();
    if (old) return old;
    const id = crypto.randomUUID();
    w.positions.unshift({
      ...op.data,
      id,
      org: op.org,
      state: "draft",
      version: 1,
      reason: "",
      assigned: [],
    });
    return result(id, 1);
  }
  const s = op.type === "move" ? w.submissions.find((x) => x.id === op.id) : undefined;
  const id = op.type === "apply" ? op.listingId : op.type === "move" ? s?.listing : op.id;
  const p = w.positions.find((x) => x.id === id);
  check(p, "Posisi tidak tersedia.", 404);
  if (op.type === "move") {
    check(s, "Lamaran tidak tersedia.", 404);
    const student = a.role === "student";
    if (student)
      check(a.id === s.owner && w.orgs.some((o) => o.id === p.org && o.campus === a.campus));
    else recruiter(w, a, p);
    const old = replay();
    if (old) return old;
    check(s.version === op.version, "Tahap telah berubah. Muat ulang.", 412);
    check(options(latest(s), student).includes(op.toStatus), "Perubahan tahap tidak diizinkan.");
    return record(s, op.toStatus, student ? "student" : "recruiter");
  }
  const org = organization(w, a, p.org);
  if (op.type === "apply") check(a.role === "student" && a.profile);
  else if (op.type === "review")
    check(a.role === "moderator" && a.mfa && !a.memberships.includes(p.org));
  else check(a.role === "partner" && a.memberships.includes(p.org));
  const old = replay();
  if (old) return old;
  check(p.version === op.version, "Lowongan telah berubah. Muat ulang.", 412);
  if (op.type === "apply") {
    check(p.state === "published" && closes(p) >= now, "Lowongan tidak terbuka.", 409);
    check(
      !w.submissions.some((x) => x.owner === a.id && x.listing === p.id),
      "Lamaran sudah tercatat.",
      409,
    );
    const files = op.documentVersionIds.map((id) => {
      const file = a.docs.find((d) => d.id === id);
      check(file?.state === "ready", "Dokumen belum siap.", 422);
      return pin(file);
    });
    check(
      files.some((f) => f.kind === "cv") && new Set(files.map((f) => f.kind)).size === files.length,
      "Pilih satu CV dan maksimal satu versi tiap jenis.",
      422,
    );
    check(a.profile);
    const row: Submission = {
      id: crypto.randomUUID(),
      owner: a.id,
      name: a.profile.name,
      program: a.profile.program,
      listing: p.id,
      title: p.title,
      company: org.name,
      files,
      consent: op.consentVersion,
      version: 0,
      history: [],
    };
    w.submissions.unshift(row);
    return record(row, "submitted", "student");
  }
  if (op.type === "edit") {
    check(p.state !== "pending" && p.state !== "closed", "Lowongan tidak dapat diubah.", 409);
    Object.assign(p, op.data, { state: "draft", reason: "" });
  } else if (op.type === "submit") {
    check(p.state === "draft" && closes(p) >= now, "Periksa status dan tenggat.", 409);
    p.state = "pending";
    p.reason = "";
  } else {
    check(p.state === "pending", "Pengajuan tidak aktif.", 409);
    check(
      op.decision === "returned" ? !!op.reason : closes(p) >= now,
      "Periksa alasan atau tenggat.",
      422,
    );
    p.state = op.decision;
    p.reason = op.reason;
    w.reviews.push({
      listing: p.id,
      version: p.version,
      actor: a.id,
      decision: op.decision,
      reason: op.reason,
      at,
    });
  }
  return result(p.id, ++p.version);
}

export const portalReceipt = z.strictObject({ id: z.uuid(), version });
export const candidatePage = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      version,
      name: z.string(),
      program: z.string().nullable(),
      stage: z.enum(Object.keys(transitions) as Stage[]),
      files: z.array(
        z.object({
          id: z.uuid(),
          kind: z.enum(["cv", "portfolio", "letter", "transcript"]),
          revision: version,
        }),
      ),
    }),
  ),
});

export const draftCreate = z.strictObject({ org: z.uuid(), campus: z.uuid(), data: content });
export const draftWorkspace = z.object({
  scopes: z.array(z.object({ org: z.uuid(), company: required, campus: z.uuid(), name: required })),
  listings: z.array(
    content.extend({
      id: z.uuid(),
      version,
      state: z.enum(["draft", "pending", "published", "returned"]),
      reason: z.string().nullable(),
      company: required,
      campusName: required,
    }),
  ),
});
export const reviewQueue = z.array(
  z.object({
    id: z.uuid(),
    version,
    title: required,
    description: required,
    requirements: required,
    company: required,
    city: required,
    mode: z.enum(["onsite", "remote", "hybrid"]),
    weeks: z.number().int().positive(),
    pay: required,
    closesAt: z.iso.datetime({ offset: true }),
  }),
);
export type DraftChange =
  | (z.infer<typeof draftCreate> & { type: "create"; key: string })
  | Extract<Operation, { type: "edit" | "submit" }>
  | {
      type: "review";
      id: string;
      campus: string;
      decision: "published" | "returned";
      reason: string;
      version: number;
    };
