import { type Facet, type Job, value } from "@mk/contracts/catalog";

export const MAX_COVER_DATA_URL_LENGTH = 550_000;
export const MAX_COVER_FILE_BYTES = 400 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export function dynamicFacetOptions(
  jobs: readonly Job[],
  key: Facet,
  facets?: Record<string, string[]>,
): string[] {
  const remote = facets?.[key];
  const raw =
    remote && remote.length > 0 ? remote : jobs.map((job) => value(job, key)).filter(Boolean);
  return [...new Set(raw.map((item) => item.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "id"),
  );
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function safeCoverSrc(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:")) {
    if (trimmed.length > MAX_COVER_DATA_URL_LENGTH) return null;
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : null;
  }
  if (!/^https:\/\/[^/]/i.test(trimmed) || /[\\\s]/u.test(trimmed) || trimmed.length > 2048) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function validateCoverInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (safeCoverSrc(trimmed)) return null;
  if (trimmed.startsWith("data:")) {
    return "Gunakan gambar PNG, JPG, atau WEBP maksimal 400 KB.";
  }
  return "Gunakan tautan gambar https:// lengkap tanpa nama pengguna atau kata sandi.";
}

export function validateCoverFile(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return "Format file harus PNG, JPG, atau WEBP.";
  }
  if (file.size > MAX_COVER_FILE_BYTES) {
    return "Ukuran foto maksimal 400 KB agar tetap ringan disimpan di tab ini.";
  }
  return null;
}

const PREFIXES = new Set(["pt", "cv", "ud", "tbk", "yayasan", "koperasi"]);

export function companyInitials(company: string): string {
  const words = company
    .normalize("NFKC")
    .trim()
    .split(/[\s.,/-]+/)
    .filter(Boolean);
  const meaningful = words.filter((word) => !PREFIXES.has(word.toLowerCase()));
  const source = meaningful.length > 0 ? meaningful : words;
  if (source.length === 0) return "MK";
  const first = source[0] ?? "";
  if (source.length === 1) return first.slice(0, 2).toUpperCase();
  const second = source[1] ?? "";
  return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}

export type FieldTheme = {
  id: string;
  label: string;
  from: string;
  to: string;
  accent: string;
  line: string;
  motif: "grid" | "waves" | "bars" | "orbit" | "nodes" | "pillars" | "hex";
};

const FIELD_THEMES: Record<string, FieldTheme> = {
  teknologi: {
    id: "teknologi",
    label: "Teknologi",
    from: "#023263",
    to: "#105d77",
    accent: "#16c6c6",
    line: "#d8ffff",
    motif: "grid",
  },
  desain: {
    id: "desain",
    label: "Desain",
    from: "#003f64",
    to: "#019a9f",
    accent: "#d8ffff",
    line: "#16c6c6",
    motif: "waves",
  },
  data: {
    id: "data",
    label: "Data",
    from: "#0a223c",
    to: "#1d8497",
    accent: "#16c6c6",
    line: "#d8ffff",
    motif: "bars",
  },
  produk: {
    id: "produk",
    label: "Produk",
    from: "#023263",
    to: "#06888a",
    accent: "#d8ffff",
    line: "#16c6c6",
    motif: "orbit",
  },
  pemasaran: {
    id: "pemasaran",
    label: "Pemasaran",
    from: "#105d77",
    to: "#019a9f",
    accent: "#d8ffff",
    line: "#16c6c6",
    motif: "nodes",
  },
  keuangan: {
    id: "keuangan",
    label: "Keuangan",
    from: "#0a223c",
    to: "#003f64",
    accent: "#16c6c6",
    line: "#d8ffff",
    motif: "pillars",
  },
  operasional: {
    id: "operasional",
    label: "Operasional",
    from: "#003f64",
    to: "#105d77",
    accent: "#16c6c6",
    line: "#d8ffff",
    motif: "hex",
  },
};

export function fieldTheme(field: string | null | undefined): FieldTheme {
  const key = (field ?? "").trim().toLowerCase();
  return (
    FIELD_THEMES[key] ?? {
      id: "default",
      label: field?.trim() || "Magang",
      from: "#023263",
      to: "#105d77",
      accent: "#16c6c6",
      line: "#d8ffff",
      motif: "orbit",
    }
  );
}
