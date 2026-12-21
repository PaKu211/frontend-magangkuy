import { kinds, type Version } from "@mk/contracts/documents";

const key = "mk:sample-docs:v1";
export function readDocs(): Version[] {
  try {
    const data: Version[] = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (!Array.isArray(data)) return [];
    return data.filter(
      (v) =>
        v &&
        Object.hasOwn(kinds, v.kind) &&
        Number.isSafeInteger(v.revision) &&
        v.revision > 0 &&
        typeof v.id === "string" &&
        Number.isFinite(Date.parse(v.created)) &&
        ["ready", "blocked", "purged"].includes(v.state),
    );
  } catch {
    return [];
  }
}
export function saveDocs(rows: Version[]) {
  try {
    sessionStorage.setItem(key, JSON.stringify(rows));
  } catch {
    throw Error("Penyimpanan tab tidak tersedia. Perubahan belum disimpan.");
  }
  return rows;
}
