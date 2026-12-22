export type SessionToken = () => Promise<string | null>;
export class AccountError extends Error {}
export function client(token: SessionToken) {
  async function fetchPrivate(path: string, init: RequestInit = {}) {
    const bearer = await token();
    if (!bearer) throw new AccountError("Sesi berakhir. Silakan masuk kembali.");
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${bearer}`);
    const r = await fetch(`/api/v1/${path}`, {
      ...init,
      headers,
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    if (!r.ok)
      throw new AccountError(
        (
          {
            401: "Sesi berakhir. Silakan masuk kembali.",
            403: "Akses ditolak. Periksa keanggotaan dan verifikasi dua langkah.",
            404: "Data tidak tersedia atau akses sudah dicabut.",
            409: "Data sudah tercatat atau tahap tidak berlaku. Muat ulang daftar.",
            412: "Data telah berubah. Muat ulang sebelum melanjutkan.",
            422: "Periksa isian dan versi dokumen.",
            429: "Terlalu banyak permintaan. Coba lagi nanti.",
          } as Record<number, string>
        )[r.status] ?? "Layanan belum tersedia. Periksa kembali status sebelum mencoba lagi.",
      );
    return r;
  }
  async function read<T>(path: string, init?: RequestInit): Promise<T> {
    const r = await fetchPrivate(path, init);
    if (r.status === 204) return undefined as T;
    return r.json();
  }
  async function pages<T>(path: string) {
    const items: T[] = [];
    let cursor: string | null = null;
    do {
      const result: { items: T[]; nextCursor?: string | null } = await read(
        path +
          (cursor ? `${path.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}` : ""),
      );
      items.push(...result.items);
      cursor = result.nextCursor ?? null;
    } while (cursor);
    return items;
  }
  function write<T>(
    path: string,
    body: unknown,
    version?: number,
    method = "POST",
    key: string = crypto.randomUUID(),
  ) {
    return read<T>(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key,
        ...(version ? { "If-Match": `"${version}"` } : {}),
      },
      body: JSON.stringify(body),
    });
  }
  async function pdf(path: string) {
    const response = await fetchPrivate(path, { method: "POST" });
    if (response.headers.get("content-type")?.split(";")[0] !== "application/pdf")
      throw new AccountError("Berkas tidak tersedia.");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "CV.pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return { read, pages, write, pdf };
}
export type Api = ReturnType<typeof client>;
