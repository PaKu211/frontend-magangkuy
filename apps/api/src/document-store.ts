import postgres from "postgres";
import type { DocumentPort, Stored } from "./documents";
import { privateFiles, type R2Files, type StorageConfig } from "./private-storage";
import type { Config } from "./session";

// Minimal bindings. No bucket credentials or public object URLs are sent to clients.
export type FileBindings = StorageConfig & {
  DOCUMENTS_ENABLED?: string;
  DOCUMENT_RATE_SECRET?: string;
  PRIVATE_DOCUMENTS?: R2Files;
  PDF_SCANNER?: { fetch(request: Request): Promise<Response> };
};
type Tx = postgres.TransactionSql;
type Row = Omit<Stored, "created"> & { created: Date };
function stored(row: Row): Stored {
  return { ...row, created: row.created.toISOString() };
}
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function checksum(data: Uint8Array) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(data)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Construct one adapter per authenticated request. Never share the principal across requests.
export function configuredDocuments(env: Config): DocumentPort | undefined {
  const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  const secret = env.DOCUMENT_RATE_SECRET;
  const bucket = privateFiles(env),
    scanner = env.PDF_SCANNER,
    origin = env.APP_ORIGIN;
  if (
    env.DOCUMENTS_ENABLED !== "true" ||
    !secret ||
    secret.length < 32 ||
    !url ||
    !bucket ||
    !scanner ||
    !origin?.startsWith("https://")
  )
    return;
  const connect = () =>
    postgres(url, {
      max: 1,
      prepare: false,
      connect_timeout: 5,
      ssl: "verify-full",
      fetch_types: false,
    });
  let actor: string | undefined;
  async function transaction<T>(run: (tx: Tx) => Promise<T>) {
    const db = connect();
    try {
      return await db.begin(async (tx) => {
        if (!actor) throw Error("Missing identity");
        await tx`select set_config('app.user_id',${actor},true)`;
        const [user] = await tx`select mk.actor() as id`;
        if (!user?.id) throw Error("Inactive account");
        return run(tx);
      });
    } finally {
      await db.end({ timeout: 1 });
    }
  }
  async function metadata(tx: Tx, id: string) {
    const [row] = await tx<Row[]>`select * from mk.file_metadata(${id})`;
    return row ? stored(row) : null;
  }
  return {
    async owner(identity, source) {
      if (!source || source.length > 45) throw Error("Missing trusted source");
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const fingerprint = Array.from(
        new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(source))),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const db = connect();
      try {
        const [row] = await db.begin(async (tx) => {
          const [u] =
            await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
          if (!u) throw Error("Missing account");
          await tx`select set_config('app.user_id',${u.id}::text,true)`;
          return tx<
            { id: string | null; retry: number }[]
          >`select mk.actor() as id, case when mk.actor() is not null then mk.document_budget(${fingerprint}) else 0 end as retry`;
        });
        if (row?.retry) return { retryAfter: row.retry };
        actor = row?.id ?? undefined;
        return actor ?? null;
      } finally {
        await db.end({ timeout: 1 });
      }
    },
    async list() {
      return transaction(async (tx) =>
        (await tx<Row[]>`select * from mk.file_metadata(null)`).map(stored),
      );
    },
    async find(id) {
      return uuid.test(id) ? transaction((tx) => metadata(tx, id)) : null;
    },
    async reserve({ documentId, kind, bytes, key }) {
      if (documentId !== null && !uuid.test(documentId)) return null;
      try {
        return await transaction(async (tx) => {
          const [row] =
            await tx`select mk.reserve_document(${documentId},${kind},${bytes},${key}) as id`;
          if (!row?.id) return null;
          const version = await metadata(tx, row.id);
          if (!version) return null;
          if (version.state !== "quarantine" || Date.now() >= Date.parse(version.created) + 900000)
            return "conflict" as const;
          return {
            version,
            uploadUrl: new URL(`/api/v1/document-uploads/${version.id}`, origin).href,
          };
        });
      } catch (e) {
        if (e instanceof postgres.PostgresError && e.code === "23505") return "conflict";
        throw e;
      }
    },
    async writeOnce(v, bytes) {
      // A row lock prevents purge from racing a late upload and leaving a new orphan.
      return transaction(async (tx) => {
        const [row] = await tx`select mk.lock_upload(${v.id},${bytes.length}) as id`;
        if (!row?.id) return false;
        return bucket.create(v.objectKey, new Uint8Array(bytes));
      });
    },
    async loadImmutable(key, max) {
      return (await bucket.read(key, max))?.data ?? null;
    },
    async scan(data) {
      const result = await scanner.fetch(
        new Request("https://scanner.internal/v1/scan", {
          method: "POST",
          headers: { "Content-Type": "application/pdf" },
          body: new Uint8Array(data),
          redirect: "manual",
          signal: AbortSignal.timeout(10000),
        }),
      );
      if (
        result.status !== 200 ||
        result.headers.get("content-type")?.split(";")[0] !== "application/json"
      )
        return false;
      if (!result.body) return false;
      const reader = result.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: true });
      let text = "",
        size = 0;
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 1024) {
          await reader.cancel();
          return false;
        }
        text += decoder.decode(part.value, { stream: true });
      }
      const verdict: unknown = JSON.parse(text + decoder.decode());
      return (
        !!verdict &&
        typeof verdict === "object" &&
        Object.keys(verdict).length === 1 &&
        "clean" in verdict &&
        verdict.clean === true
      );
    },
    async finish(id, key, state, digest) {
      if (!digest) return false;
      return transaction(async (tx) => {
        const [row] = await tx`select mk.finish_document(${id},${key},${state},${digest}) as ok`;
        return row?.ok === true;
      });
    },
    async issue(g) {
      const token = crypto.randomUUID();
      return transaction(async (tx) => {
        const [row] =
          await tx`select mk.issue_download(${g.versionId},${token},${new Date(g.expires)}) as ok`;
        return row?.ok ? token : null;
      });
    },
    async resolve(token) {
      if (!uuid.test(token)) return null;
      return transaction(async (tx) => {
        const [row] = await tx<
          { versionId: string; owner: string; expires: Date }[]
        >`select * from mk.redeem_download(${token})`;
        return row ? { ...row, expires: row.expires.getTime() } : null;
      });
    },
    async retire(id) {
      if (!uuid.test(id)) return "missing";
      try {
        const key = await transaction(async (tx) => {
          const [row] = await tx`select mk.retire_document(${id}) as key`;
          return row?.key;
        });
        if (!key) return "missing";
        await bucket.delete(key);
        return "removed";
      } catch (e) {
        if (e instanceof postgres.PostgresError && e.code === "23503") return "pinned";
        throw e;
      }
    },
  };
}
