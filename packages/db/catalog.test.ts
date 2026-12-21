import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

const sql = (name: string) => readFileSync(new URL(`${name}.sql`, import.meta.url), "utf8");
it("projects only approved, currently published listings and removes suspended partnerships", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role mk_runtime nologin nobypassrls");
    await db.exec(sql("001_identity"));
    await db.exec(sql("002_profile"));
    await db.exec("insert into mk.users(display_name) values('A')");
    for (const file of ["003_domain", "fixtures/domain", "007_catalog", "008_catalog_metadata"])
      await db.exec(sql(file));
    await db.exec("set role mk_runtime");
    const list = async () =>
      (await db.query("select title,company,expired from mk.published_catalog order by title"))
        .rows;
    expect(await list()).toEqual([
      { title: "expired", company: "Partner X", expired: true },
      { title: "open", company: "Partner X", expired: false },
      { title: "other", company: "Partner Y", expired: false },
    ]);
    await expect(db.exec("delete from mk.published_catalog")).rejects.toThrow();
    await db.exec(
      "reset role;update mk.listings set published_at=now()+interval '1 day' where title='other';update mk.partnerships set state='suspended' where company_id=(select id from mk.organizations where slug='x');set role mk_runtime",
    );
    expect(await list()).toEqual([]);
    await db.exec("reset role");
    await db.exec(sql("rollback/008_catalog_metadata"));
    await db.exec(sql("rollback/007_catalog"));
    expect((await db.query("select count(*)::int as n from mk.listings")).rows).toEqual([{ n: 5 }]);
  } finally {
    await db.close();
  }
}, 60000);
