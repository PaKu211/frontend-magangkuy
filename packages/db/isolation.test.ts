import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("isolates identities on reuse of the same database session", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE ROLE mk_runtime NOLOGIN NOBYPASSRLS;");
    await db.exec(readFileSync(new URL("./001_identity.sql", import.meta.url), "utf8"));
    await db.exec(`INSERT INTO mk.users(display_name) VALUES ('A'),('B');
INSERT INTO mk.organizations(kind,name,slug) VALUES ('university','Demo','demo');
INSERT INTO mk.memberships(user_id,org_id,org_kind,role,state)
SELECT u.id,o.id,o.kind,'student','active' FROM mk.users u CROSS JOIN mk.organizations o WHERE u.display_name='A';`);
    const ids = (await db.query<{ id: string }>("select id from mk.users order by display_name"))
      .rows;
    await db.exec("SET ROLE mk_runtime");
    const read = (id?: string) =>
      db.transaction(async (tx) => {
        if (id) await tx.query("select set_config('app.user_id',$1,true)", [id]);
        return (
          await tx.query(
            "select display_name, (select count(*)::int from mk.memberships) as memberships from mk.users",
          )
        ).rows;
      });
    expect(await read()).toEqual([]);
    expect(await read(ids[0]?.id)).toEqual([{ display_name: "A", memberships: 1 }]);
    expect(await read()).toEqual([]);
    expect(await read(ids[1]?.id)).toEqual([{ display_name: "B", memberships: 0 }]);
    await expect(db.query("select * from mk.identities")).rejects.toThrow(/permission denied/);
    await expect(db.query("update mk.memberships set role='campus_admin'")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.close();
  }
}, 30000);
