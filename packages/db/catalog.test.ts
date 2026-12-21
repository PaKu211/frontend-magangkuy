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

it("M14.8 locks assignments, verifies MFA and revokes access on the next read", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role mk_runtime nologin nobypassrls");
    for (const file of ["001_identity", "002_profile", "003_domain"]) await db.exec(sql(file));
    await db.exec("insert into mk.users(display_name) values('A')");
    await db.exec(sql("fixtures/domain"));
    await db.exec(sql("009_recruiters"));
    await db.exec(sql("011_portals"));
    await db.exec("update mk.memberships set role='campus_admin' where role='moderator'");
    const [ids] = (
      await db.query<Record<string, string>>(
        `select l.id as job,l.campus_id as campus,m.id as member,m.user_id as staff,(select id from mk.users where display_name='Moderator') as admin from mk.listings l join mk.memberships m on m.org_id=l.company_id join mk.users u on u.id=m.user_id where l.title='open' and u.display_name='Revoked'`,
      )
    ).rows;
    if (!ids) throw Error();
    await db.exec("set role mk_runtime");
    const login = (id: string | undefined, mfa = false) =>
      db.query("select set_config('app.user_id',$1,false), set_config('app.mfa',$2,false)", [
        id,
        String(mfa),
      ]);
    const assign = (version: number, grant: boolean) =>
      db.query("select mk.set_recruiter($1,$2,$3,$4,$5,'rotation') as version", [
        ids.campus,
        ids.job,
        ids.member,
        version,
        grant,
      ]);
    const canRead = async () =>
      (await db.query<{ ok: boolean }>("select mk.recruits($1) as ok", [ids.job])).rows[0]?.ok;
    await login(ids.admin);
    await expect(assign(1, true)).rejects.toThrow();
    await login(ids.admin, true);
    expect((await assign(1, true)).rows).toEqual([{ version: 2 }]);
    await expect(assign(1, false)).rejects.toThrow();
    await login(ids.staff, true);
    expect(await canRead()).toBe(true);
    await expect(assign(2, false)).rejects.toThrow();
    await login(ids.admin, true);
    expect((await assign(2, false)).rows).toEqual([{ version: 3 }]);
    await login(ids.staff);
    expect(await canRead()).toBe(false);
    await db.exec("reset role");
    expect(
      (
        await db.query(
          "select result from mk.audit_events where action='recruiter.assignment' order by created_at",
        )
      ).rows,
    ).toEqual([{ result: "granted" }, { result: "revoked" }]);
    await login(ids.admin, true);
    await assign(3, true);
    expect((await db.query("select mk.staffing($1) as jobs", [ids.campus])).rows[0]).toMatchObject({
      jobs: expect.any(Array),
    });
    await db.exec(
      "update mk.partnerships set state='suspended';update mk.partnerships set state='verified';set role mk_runtime",
    );
    await login(ids.staff, true);
    expect(await canRead()).toBe(false);
    await expect(db.query("select mk.staffing($1)", [ids.campus])).rejects.toThrow();
    await db.exec("reset role");
    await db.exec(sql("rollback/011_portals"));
    await db.exec(sql("rollback/009_recruiters"));
  } finally {
    await db.close();
  }
}, 60000);

it("F03 pages over 1000 rows, keeps global facets and rejects a stale cursor", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role mk_runtime nologin nobypassrls");
    for (const file of [
      "001_identity",
      "002_profile",
      "003_domain",
      "fixtures/domain",
      "007_catalog",
      "008_catalog_metadata",
      "010_catalog_search",
    ])
      await db.exec(sql(file));
    await db.exec(`insert into mk.listings(campus_id,company_id,title,description,requirements,mode,channel,state,published_at,skills,city,closes_at)
 select campus_id,company_id,'Extra '||i,'D','R','remote','internal','published',now(),array['Python'],'Bogor',now()+interval '1 day'
 from mk.listings cross join generate_series(1,1005) i where title='open';set role mk_runtime`);
    const read = async (cursor: string | null) =>
      (
        await db.query<{
          data: { ids: string[]; total: number; facets: { city: string[] }; valid: boolean };
        }>("select mk.search_catalog('PYthon extra','{\"mode\":[\"Remote\"]}','pay',$1,20) data", [
          cursor,
        ])
      ).rows[0]?.data;
    const first = await read(null);
    expect(first?.total).toBe(1005);
    expect(first?.facets.city).toContain("Bogor");
    expect(first?.ids.length).toBe(21);
    expect((await read(first?.ids[19] ?? null))?.ids[0]).toBe(first?.ids[20]);
    expect((await read(crypto.randomUUID()))?.valid).toBe(false);
  } finally {
    await db.close();
  }
}, 60000);

it("rehearses the staging schema with synthetic data and closed runtime roles", async () => {
  const db = new PGlite();
  try {
    for (const file of [
      "staging/000_roles",
      "001_identity",
      "002_profile",
      "003_domain",
      "004_personal",
      "005_documents",
      "006_document_maintenance",
      "007_catalog",
      "008_catalog_metadata",
      "009_recruiters",
      "010_catalog_search",
      "011_portals",
      "012_identity_plan",
      "staging/demo",
    ])
      await db.exec(sql(file));
    await db.exec("set role mk_runtime");
    expect((await db.query("select count(*)::int n from mk.published_catalog")).rows).toEqual([
      { n: 24 },
    ]);
    expect((await db.query("select count(*)::int n from mk.users")).rows).toEqual([{ n: 0 }]);
    await expect(db.query("select mk.claim_document_cleanup()")).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 60000);
