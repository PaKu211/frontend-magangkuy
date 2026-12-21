export type StorageConfig = {
  DOCUMENT_STORAGE?: string;
  SUPABASE_URL?: string;
  SUPABASE_STORAGE_SECRET?: string;
  SUPABASE_BUCKET?: string;
};
export type R2Files = {
  put(key: string, bytes: Uint8Array<ArrayBuffer>, options: { onlyIf: Headers }): Promise<unknown>;
  get(key: string): Promise<{ size: number; arrayBuffer(): Promise<ArrayBuffer> } | null>;
  delete(key: string): Promise<void>;
};
type Files = {
  create(key: string, data: Uint8Array<ArrayBuffer>): Promise<boolean>;
  read(key: string, max: number): Promise<{ size: number; data: Uint8Array } | null>;
  delete(key: string): Promise<void>;
};
function unavailable(): never {
  throw Error("Private storage unavailable");
}
export function supabase(env: StorageConfig, transport = fetch): Files | undefined {
  const { SUPABASE_URL: url, SUPABASE_STORAGE_SECRET: secret, SUPABASE_BUCKET: bucket } = env;
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
    !bucket ||
    !/^[-a-z0-9_]{1,63}$/.test(bucket) ||
    !secret?.startsWith("sb_secret_") ||
    secret.length < 32
  )
    return;
  const call = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("apikey", secret);
    return transport(`${url}/storage/v1/${path}`, {
      ...init,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
  };
  async function privatePath(key: string) {
    if (!/^private\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)) unavailable();
    const response = await call(`bucket/${bucket}`);
    if (!response.ok) unavailable();
    const info = (await response.json()) as {
      id: string;
      public: boolean;
      file_size_limit: number;
      allowed_mime_types: unknown;
    };
    if (
      info.id !== bucket ||
      info.public !== false ||
      info.file_size_limit !== 5242880 ||
      !Array.isArray(info.allowed_mime_types) ||
      info.allowed_mime_types.length !== 1 ||
      info.allowed_mime_types[0] !== "application/pdf"
    )
      unavailable();
    return `${bucket}/${key}`;
  }
  return {
    async create(key, data) {
      const r = await call(`object/${await privatePath(key)}`, {
        method: "POST",
        headers: { "Content-Type": "application/pdf", "x-upsert": "false" },
        body: data,
      });
      if (r.status === 409) return false;
      if (r.status === 400 && ((await r.json()) as { error?: string }).error === "Duplicate")
        return false;
      if (!r.ok) unavailable();
      return true;
    },
    async read(key, max) {
      const r = await call(`object/authenticated/${await privatePath(key)}`);
      if (r.status === 404) return null;
      const size = Number(r.headers.get("content-length"));
      if (r.status !== 200 || !r.body || !Number.isSafeInteger(size) || size < 1 || size > max)
        unavailable();
      const reader = r.body.getReader(),
        data = new Uint8Array(size);
      let offset = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (offset + value.length > size) {
          await reader.cancel();
          unavailable();
        }
        data.set(value, offset);
        offset += value.length;
      }
      if (offset !== size) unavailable();
      return { data, size };
    },
    async delete(key) {
      await privatePath(key);
      const r = await call(`object/${bucket}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [key] }),
      });
      if (!r.ok) unavailable();
      const removed: unknown = await r.json();
      if (!Array.isArray(removed)) unavailable();
      if (removed.length === 1 && removed[0]?.name === key) return;
      // Empty results can also mean the object was invisible to DELETE.
      const check = await call(`object/authenticated/${bucket}/${key}`, { method: "HEAD" });
      if (check.status !== 404) unavailable();
    },
  };
}
export function privateFiles(
  env: StorageConfig & { PRIVATE_DOCUMENTS?: R2Files },
): Files | undefined {
  if (env.DOCUMENT_STORAGE === "supabase") return supabase(env);
  const r2 = env.PRIVATE_DOCUMENTS;
  if ((env.DOCUMENT_STORAGE !== undefined && env.DOCUMENT_STORAGE !== "r2") || !r2) return;
  return {
    async create(key, data) {
      return !!(await r2.put(key, data, { onlyIf: new Headers({ "If-None-Match": "*" }) }));
    },
    async read(key, max) {
      const object = await r2.get(key);
      if (!object) return null;
      if (object.size > max) unavailable();
      const data = new Uint8Array(await object.arrayBuffer());
      if (data.length !== object.size) unavailable();
      return { size: object.size, data };
    },
    delete: (key) => r2.delete(key),
  };
}
