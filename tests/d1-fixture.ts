import type { DatabaseSync } from "node:sqlite";

export function sqliteStorage(db: DatabaseSync) {
  return {
    prepare(sql: string) {
      const stmt = db.prepare(sql);
      let values: (string | number | null)[] = [];
      return {
        bind(...args: typeof values) {
          values = args;
          return this;
        },
        async first<T>() {
          return (stmt.get(...values) ?? null) as T | null;
        },
        async run() {
          return { meta: { changes: Number(stmt.run(...values).changes) } };
        },
      };
    },
    async batch(ops: Array<{ run(): Promise<unknown> }>) {
      db.exec("BEGIN");
      try {
        for (const op of ops) await op.run();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
