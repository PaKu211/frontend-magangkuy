import { kinds as docKinds } from "@mk/contracts/documents";
import { current, type Entry, type Stage, sourceUrl, stages } from "@mk/contracts/tracker";
import { safeCoverSrc } from "./job-media";

export const MAX_BACKUP_CHARS = 2_000_000;
export const MAX_BACKUP_ENTRIES = 200;

export type BackupPayload = {
  schema: 1;
  exportedAt: string;
  applications: Entry[];
};

export function serializeBackup(rows: Entry[], exportedAt = new Date().toISOString()): string {
  const payload: BackupPayload = { schema: 1, exportedAt, applications: rows };
  return JSON.stringify(payload, null, 2);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isValidIso = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));

function sanitizeEntry(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null;
  const { id, title, company, city, mode, logo, version, archived, history, notes } = raw;
  if (
    typeof id !== "string" ||
    !id.trim() ||
    id.length > 120 ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 160 ||
    typeof company !== "string" ||
    !company.trim() ||
    company.length > 160 ||
    typeof city !== "string" ||
    city.length > 100 ||
    typeof mode !== "string" ||
    mode.length > 60 ||
    typeof logo !== "number" ||
    !Number.isInteger(logo) ||
    logo < 0 ||
    logo > 5 ||
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1 ||
    typeof archived !== "boolean" ||
    !Array.isArray(history) ||
    history.length === 0 ||
    !Array.isArray(notes)
  ) {
    return null;
  }

  const parsedHistory: Entry["history"] = [];
  for (const item of history) {
    if (!isRecord(item)) return null;
    if (
      typeof item.seq !== "number" ||
      !Number.isInteger(item.seq) ||
      item.seq < 1 ||
      typeof item.stage !== "string" ||
      !Object.hasOwn(stages, item.stage) ||
      !isValidIso(item.at)
    ) {
      return null;
    }
    parsedHistory.push({
      seq: item.seq,
      stage: item.stage as Stage,
      at: item.at,
      ...(item.dateOnly === true ? { dateOnly: true } : {}),
    });
  }

  const parsedNotes: Entry["notes"] = [];
  for (const note of notes) {
    if (!isRecord(note)) return null;
    if (
      typeof note.id !== "string" ||
      !note.id.trim() ||
      typeof note.body !== "string" ||
      !note.body.trim() ||
      note.body.length > 4000 ||
      !isValidIso(note.updated)
    ) {
      return null;
    }
    parsedNotes.push({ id: note.id, body: note.body, updated: note.updated });
  }

  let external: Entry["external"];
  if (raw.external !== undefined) {
    if (!isRecord(raw.external)) return null;
    const source = typeof raw.external.source === "string" ? raw.external.source.trim() : "";
    if (source && !sourceUrl(source)) return null;
    const closesAt = raw.external.closesAt;
    if (closesAt !== null && !isValidIso(closesAt)) return null;
    const zone = raw.external.zone;
    if (zone !== "Asia/Jakarta") return null;
    const rawCover =
      typeof raw.external.coverImage === "string" ? raw.external.coverImage.trim() : "";
    if (rawCover && !safeCoverSrc(rawCover)) return null;
    external = {
      source,
      closesAt,
      zone: "Asia/Jakarta",
      ...(rawCover ? { coverImage: rawCover } : {}),
    };
  }

  let attachments: Entry["attachments"];
  if (raw.attachments !== undefined) {
    if (!Array.isArray(raw.attachments)) return null;
    const parsedPins: NonNullable<Entry["attachments"]> = [];
    for (const pin of raw.attachments) {
      if (!isRecord(pin)) return null;
      if (
        typeof pin.id !== "string" ||
        !pin.id.trim() ||
        typeof pin.kind !== "string" ||
        !Object.hasOwn(docKinds, pin.kind) ||
        typeof pin.revision !== "number" ||
        !Number.isInteger(pin.revision) ||
        pin.revision < 1
      ) {
        return null;
      }
      parsedPins.push({
        id: pin.id,
        kind: pin.kind as keyof typeof docKinds,
        revision: pin.revision,
      });
    }
    attachments = parsedPins;
  }

  return {
    id: id.trim(),
    title: title.trim(),
    company: company.trim(),
    city: city.trim(),
    mode: mode.trim(),
    logo,
    version,
    archived,
    history: parsedHistory,
    notes: parsedNotes,
    ...(external ? { external } : {}),
    ...(attachments ? { attachments } : {}),
  };
}

export type ParseBackupResult =
  { ok: true; applications: Entry[]; skipped: number } | { ok: false; error: string };

export function parseBackupJson(text: string): ParseBackupResult {
  if (text.length > MAX_BACKUP_CHARS) {
    return { ok: false, error: "Ukuran berkas cadangan terlalu besar (maksimal 2 MB)." };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Format berkas bukan JSON yang valid." };
  }
  if (!isRecord(raw) || raw.schema !== 1 || !Array.isArray(raw.applications)) {
    return { ok: false, error: "Struktur cadangan tidak dikenali. Gunakan berkas JSON Magangkuy." };
  }
  if (raw.applications.length === 0) {
    return { ok: false, error: "Berkas cadangan tidak berisi data lamaran." };
  }
  if (raw.applications.length > MAX_BACKUP_ENTRIES) {
    return {
      ok: false,
      error: `Terlalu banyak entri dalam satu cadangan (maksimal ${MAX_BACKUP_ENTRIES}).`,
    };
  }
  const seen = new Set<string>();
  const applications: Entry[] = [];
  let skipped = 0;
  for (const item of raw.applications) {
    const entry = sanitizeEntry(item);
    if (!entry || seen.has(entry.id)) {
      skipped += 1;
      continue;
    }
    seen.add(entry.id);
    applications.push(entry);
  }
  if (applications.length === 0) {
    return { ok: false, error: "Tidak ada data lamaran valid di dalam berkas cadangan." };
  }
  return { ok: true, applications, skipped };
}

export function mergeEntries(
  existing: Entry[],
  incoming: Entry[],
  mode: "merge" | "replace",
): { rows: Entry[]; added: number; skipped: number } {
  if (mode === "replace") {
    return { rows: incoming, added: incoming.length, skipped: 0 };
  }
  const ids = new Set(existing.map((r) => r.id));
  const fresh: Entry[] = [];
  let skipped = 0;
  for (const entry of incoming) {
    if (ids.has(entry.id)) {
      skipped += 1;
      continue;
    }
    ids.add(entry.id);
    fresh.push(entry);
  }
  return { rows: [...fresh, ...existing], added: fresh.length, skipped };
}

export type KanbanColumn = {
  id: string;
  label: string;
  stages: Stage[];
  tone: "neutral" | "info" | "accent" | "success" | "muted";
};

export const kanbanColumns: KanbanColumn[] = [
  { id: "preparing", label: "Persiapan", stages: ["preparing"], tone: "neutral" },
  { id: "submitted", label: "Dilamar", stages: ["submitted"], tone: "info" },
  { id: "review", label: "Seleksi & Tes", stages: ["screening", "test"], tone: "accent" },
  { id: "interview", label: "Wawancara", stages: ["interview"], tone: "accent" },
  { id: "offered", label: "Penawaran", stages: ["offered"], tone: "success" },
  {
    id: "closed",
    label: "Selesai",
    stages: ["accepted", "declined", "rejected", "withdrawn"],
    tone: "muted",
  },
];

export function groupKanban(rows: Entry[]) {
  return kanbanColumns.map((col) => ({
    ...col,
    items: rows.filter((row) => col.stages.includes(current(row))),
  }));
}
