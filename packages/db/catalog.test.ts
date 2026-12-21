import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it, vi } from "vitest";
import demo from "../../apps/api/src/staging";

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
      "013_internal_requests",
      "staging/demo",
      "staging/catalog_role",
    ])
      await db.exec(sql(file));
    await db.exec("set role mk_runtime");
    expect((await db.query("select count(*)::int n from mk.published_catalog")).rows).toEqual([
      { n: 24 },
    ]);
    expect((await db.query("select count(*)::int n from mk.users")).rows).toEqual([{ n: 0 }]);
    await expect(db.query("select mk.claim_document_cleanup()")).rejects.toThrow();
    await db.exec("reset role;set role mk_catalog_demo");
    expect(
      (await db.query("select mk.search_catalog('SQL','{}','newest',null,18)->>'total' as n")).rows,
    ).toEqual([{ n: "4" }]);
    await expect(db.query("select * from mk.users")).rejects.toThrow();
    await expect(db.query("select * from mk.listings")).rejects.toThrow();
    await db.exec("reset role;create role anon;create role authenticated;create role service_role");
    await db.exec(sql("staging/demo_catalog"));
    await db.exec("set role anon");
    await expect(db.query("select * from mk.listings")).rejects.toThrow();
    const query = async () =>
      (await db.query<{ rows: { id: string }[] }>("select public.magangkuy_demo_catalog() as rows"))
        .rows[0]?.rows;
    const rows = await query();
    expect(rows).toHaveLength(24);
    const env = {
      DEMO_SOURCE: "supabase_https",
      DEMO_CATALOG_URL: "https://abcdefghijklmnopqrst.supabase.co",
      DEMO_PUBLISHABLE_KEY: "sb_publishable_demo",
      CATALOG_ENABLED: "true",
    };
    const get = async (suffix: string) => demo.request(`/api/v1/listings${suffix}`, {}, env);
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      expect(input).toBe(`${env.DEMO_CATALOG_URL}/rest/v1/rpc/magangkuy_demo_catalog`);
      expect(init.headers).toEqual({ apikey: env.DEMO_PUBLISHABLE_KEY });
      expect(init.redirect).toBe("manual");
      return Response.json(rows);
    });
    try {
      const first = (await (await get("?limit=18")).json()) as {
        nextCursor: string;
        items: unknown[];
      };
      expect(first.items).toHaveLength(18);
      expect(
        ((await (await get(`?cursor=${first.nextCursor}`)).json()) as { items: unknown[] }).items,
      ).toHaveLength(6);
      expect(await (await get("?q=SQL")).json()).toMatchObject({ persistent: true, total: 4 });
      expect(await (await get(`?ref=${rows?.[23]?.id}`)).json()).toMatchObject({ total: 1 });
      expect(await (await get(`/${rows?.[23]?.id}`)).json()).toMatchObject({
        data: { id: rows?.[23]?.id },
      });
      vi.stubGlobal("fetch", async () => new Response(null, { status: 502 }));
      expect((await get("")).status).toBe(503);
    } finally {
      vi.unstubAllGlobals();
    }
    await db.exec("reset role;update mk.partnerships set state='suspended';set role anon");
    expect(await query()).toEqual([]);
  } finally {
    await db.close();
  }
}, 60000);

it("serializes internal submission and stage receipts with a scoped actor", async () => {
  const db = new PGlite();
  try {
    for (const file of [
      "staging/000_roles",
      "001_identity",
      "002_profile",
      "003_domain",
      "004_personal",
    ])
      await db.exec(sql(file));
    await db.exec("insert into mk.users(display_name) values('A')");
    for (const file of ["fixtures/domain", "013_internal_requests"]) await db.exec(sql(file));
    const [row] = (
      await db.query<{ student: string; staff: string; cv: string; job: string }>(
        `select v.owner_id student,v.id cv,(select id from mk.users where display_name='Recruiter') staff,(select id from mk.listings where title='open') job from mk.document_versions v where object_key='private-A1'`,
      )
    ).rows;
    if (!row) throw Error();
    await db.exec("set role mk_runtime");
    const login = (id: string) => db.query("select set_config('app.user_id',$1,false)", [id]);
    const key = crypto.randomUUID(),
      move = crypto.randomUUID();
    await login(row.student);
    const apply = (version = 1) =>
      db.query<{ id: string }>(
        "select * from mk.internal_request($1,$2,$3,'sim-1',array[$4::uuid],null)",
        [key, row.job, version, row.cv],
      );
    const first = (await apply()).rows[0];
    expect((await apply()).rows[0]).toEqual(first);
    await expect(apply(2)).rejects.toThrow();
    await login(row.staff);
    const advance = () =>
      db.query("select * from mk.internal_request($1,$2,1,null,null,'screening')", [
        move,
        first?.id,
      ]);
    expect((await advance()).rows[0]).toMatchObject({ version: 2 });
    expect((await advance()).rows[0]).toMatchObject({ version: 2 });
    await login(row.student);
    expect((await db.query("select status from mk.applications")).rows).toEqual([
      { status: "screening" },
    ]);
    await db.exec("reset role;update mk.assignments set revoked_at=now();set role mk_runtime");
    await login(row.staff);
    await expect(advance()).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 60000);
