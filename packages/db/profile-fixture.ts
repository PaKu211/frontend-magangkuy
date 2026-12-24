import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

export async function profileFixture() {
  const db = new PGlite();
  await db.exec("create role mk_runtime nologin nobypassrls");
  for (const name of ["001_identity", "002_profile", "012_identity_plan"])
    await db.exec(readFileSync(new URL(`./${name}.sql`, import.meta.url), "utf8"));
  // Reuse one session, but run each API transaction under the restricted role.
  const connection = {
    begin: (
      run: (
        query: (sql: TemplateStringsArray, ...params: unknown[]) => Promise<unknown[]>,
      ) => Promise<unknown>,
    ) =>
      db.transaction(async (tx) => {
        await tx.exec("set local role mk_runtime");
        return run(async (sql, ...params) => (await tx.sql(sql, ...params)).rows);
      }),
    end: async () => {},
  };
  return { db, connection };
}
