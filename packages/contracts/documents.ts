export const kinds = {
  cv: "CV",
  portfolio: "Portofolio",
  transcript: "Transkrip",
  letter: "Surat lamaran",
};
export type Kind = keyof typeof kinds;
export const limit = 5 * 1024 * 1024;
export type Scan = "quarantine" | "ready" | "blocked" | "purged";
export type Version = {
  id: string;
  kind: Kind;
  revision: number;
  size: number;
  created: string;
  state: Scan;
};
export type Pin = Pick<Version, "id" | "kind" | "revision">;
export function validateMeta(size: number, type: string) {
  if (!Number.isInteger(size) || size < 1 || size > limit)
    throw Error("Ukuran PDF harus lebih dari 0 dan maksimal 5 MiB.");
  if (type !== "application/pdf") throw Error("Pilih berkas PDF.");
}
export function checkPdf(bytes: Uint8Array, declared: number) {
  validateMeta(declared, "application/pdf");
  const text = new TextDecoder();
  if (
    bytes.length !== declared ||
    !/^%PDF-[12]\.\d/.test(text.decode(bytes.subarray(0, 8))) ||
    !text.decode(bytes.slice(-64)).trimEnd().endsWith("%%EOF")
  )
    throw Error("Isi berkas tidak sesuai dengan format atau ukuran PDF.");
}
export function nextRevision(rows: Version[], kind: Kind) {
  return 1 + rows.reduce((n, v) => (v.kind === kind ? Math.max(v.revision, n) : n), 0);
}
export function begin(rows: Version[], kind: Kind, size: number): Version {
  validateMeta(size, "application/pdf");
  return {
    kind,
    id: crypto.randomUUID(),
    revision: nextRevision(rows, kind),
    state: "quarantine",
    size,
    created: new Date().toISOString(),
  };
}
export async function inspect(
  v: Version,
  bytes: Uint8Array,
  scanner: (data: Uint8Array) => Promise<boolean>,
): Promise<Version> {
  if (v.state !== "quarantine") throw Error("Versi ini tidak berada dalam karantina.");
  try {
    checkPdf(bytes, v.size);
    if ((await scanner(bytes)) === true) return { ...v, state: "ready" };
  } catch {
    // No positive verdict means no access, including when the scanner is offline.
  }
  return { ...v, state: "blocked" };
}
export function pin(v: Version): Pin {
  if (v.state !== "ready") throw Error("Pilih versi yang siap.");
  return { id: v.id, kind: v.kind, revision: v.revision };
}
export function purge(v: Version, used: Set<string>): Version {
  if (used.has(v.id)) throw Error("Versi ini masih terlampir pada lamaran.");
  return { ...v, state: "purged" };
}
