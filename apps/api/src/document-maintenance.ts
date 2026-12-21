import { type Monitoring, monitor } from "@mk/contracts/monitor";
import postgres from "postgres";
import { type StorageConfig, supabase } from "./private-storage";

type Maintenance = Monitoring &
  StorageConfig & {
    DOCUMENT_CLEANUP_ENABLED?: string;
    CLEANUP_DATABASE_URL?: string;
    PRIVATE_DOCUMENTS?: { delete(key: string): Promise<void> };
  };

// Scheduled-only entry point. The API Worker never receives maintenance credentials.
export async function sweep(env: Maintenance) {
  if (env.DOCUMENT_CLEANUP_ENABLED !== "true") return 0;
  const bucket =
    env.DOCUMENT_STORAGE === "supabase"
      ? supabase(env)
      : env.DOCUMENT_STORAGE === undefined || env.DOCUMENT_STORAGE === "r2"
        ? env.PRIVATE_DOCUMENTS
        : undefined;
  if (!bucket || !env.CLEANUP_DATABASE_URL) throw Error("Missing maintenance bindings");
  const db = postgres(env.CLEANUP_DATABASE_URL, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    // Commit revocations before storage I/O. An interrupted batch becomes eligible again.
    const batch = await db<
      { target: string; key_name: string }[]
    >`select * from mk.claim_document_cleanup()`;
    let failed = 0;
    for (const row of batch) {
      try {
        await bucket.delete(row.key_name);
        await db`select mk.complete_document_cleanup(${row.target})`;
      } catch {
        failed++;
      }
    }
    if (failed) throw Error("Incomplete cleanup");
    return batch.length;
  } catch {
    throw Error("Document maintenance failed");
  } finally {
    await db.end({ timeout: 1 });
  }
}
export default {
  async scheduled(_controller: unknown, env: Maintenance) {
    try {
      await sweep(env);
    } catch {
      await monitor(env)?.("cleanup_failure");
      throw Error("Document maintenance failed");
    }
  },
};
