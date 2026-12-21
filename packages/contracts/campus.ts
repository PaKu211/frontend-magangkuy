import { type Actor, Denied, execute, type Workspace } from "./partner";

export type Report = { id: string; listing: string; reporter: string; campus: string; category: string; detail: string; state: "open" | "resolved"; version: number };
export type Audit = { actor: string; campus: string; target: string; action: string; reason: string; at: string };
export type CampusWorkspace = Workspace & { reports?: Report[]; campusAudit?: Audit[] };
export const categories = ["Informasi tidak akurat", "Permintaan pembayaran", "Identitas mencurigakan", "Lainnya"] as const;
function requireAccess(ok: unknown, message = "Akses tidak tersedia.", status: 403 | 404 | 409 | 412 | 422 = 403): asserts ok {
  if (!ok) throw new Denied(message, status);
}
function moderator(a: Actor) {
  requireAccess(a.role === "moderator" && a.mfa === true);
}
export function campusView(w: CampusWorkspace, a: Actor) {
  moderator(a);
  const orgs = w.orgs.filter(o => o.campus === a.campus && !a.memberships.includes(o.id));
  const positions = w.positions.filter(p => orgs.some(o => o.id === p.org));
  const reports = (w.reports ?? []).filter(r => r.campus === a.campus && positions.some(p => p.id === r.listing)).map(({ reporter: _reporter, ...r }) => r);
  const count = new Set(w.submissions.filter(s => positions.some(p => p.id === s.listing)).map(s => s.owner)).size;
  return { orgs, positions, reports, participantCount: count >= 5 ? count : null, audit: (w.campusAudit ?? []).filter(r => r.campus === a.campus) };
}
export type CampusAction =
  | { type: "review"; id: string; version: number; decision: "published" | "returned"; reason: string }
  | { type: "verify"; id: string; expected: "verified" | "unverified" | "suspended"; status: "verified" | "suspended"; reason: string }
  | { type: "close"; id: string; version: number; reason: string }
  | { type: "resolve"; id: string; version: number; reason: string };
export function moderate(original: CampusWorkspace, a: Actor, op: CampusAction, now = Date.now()): CampusWorkspace {
  const view = campusView(original, a);
  const reason = op.reason.trim();
  requireAccess(reason.length > 0 && reason.length <= 600, "Alasan wajib, maksimal 600 karakter.", 422);
  let w = structuredClone(original);
  if (op.type === "verify") {
    const org = w.orgs.find(o => o.id === op.id && view.orgs.some(v => v.id === o.id));
    requireAccess(org);
    requireAccess(org.status === op.expected, "Status berubah. Muat ulang.", 412);
    requireAccess(org.status !== op.status, "Tidak ada perubahan.", 409);
    org.status = op.status;
    if (op.status === "suspended") for (const p of w.positions.filter(p => p.org === org.id && p.state !== "closed")) {
      p.state = "closed"; p.reason = reason; p.version++;
    }
  } else if (op.type === "resolve") {
    const report = w.reports?.find(r => r.id === op.id && view.reports.some(v => v.id === r.id));
    requireAccess(report);
    requireAccess(report.version === op.version, "Versi berubah.", 412);
    requireAccess(report.state === "open", "Laporan sudah selesai.", 409);
    report.state = "resolved"; report.version++;
  } else {
    const p = w.positions.find(p => p.id === op.id && view.positions.some(v => v.id === p.id));
    requireAccess(p);
    requireAccess(p.version === op.version, "Versi berubah.", 412);
    if (op.type === "review") {
      w = execute(w, a, { ...op, reason, key: crypto.randomUUID() }, now).workspace as CampusWorkspace;
    } else {
      requireAccess(p.state !== "closed", "Lowongan sudah ditutup.", 409);
      p.state = "closed"; p.reason = reason; p.version++;
    }
  }
  (w.campusAudit ??= []).push({ actor: a.id, campus: a.campus, target: op.id, action: op.type, reason, at: new Date(now).toISOString() });
  return w;
}
export function reportListing(original: CampusWorkspace, a: Actor, listing: string, category: string, detail: string): CampusWorkspace {
  requireAccess(a.role === "student");
  const p = original.positions.find(p => p.id === listing && p.state === "published");
  requireAccess(p && original.orgs.some(o => o.id === p.org && o.campus === a.campus && o.status === "verified"), "Lowongan tidak tersedia.", 404);
  requireAccess(categories.some(c => c === category) && detail.trim().length > 0 && detail.length <= 1000, "Periksa laporan.", 422);
  requireAccess(!(original.reports ?? []).some(r => r.reporter === a.id && r.listing === listing), "Laporan sudah tercatat.", 409);
  const w = structuredClone(original);
  (w.reports ??= []).push({ id: crypto.randomUUID(), listing, reporter: a.id, campus: a.campus, category, detail: detail.trim(), state: "open", version: 1 });
  return w;
}
