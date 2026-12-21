import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

const sql = (file: string) => readFileSync(new URL(`${file}.sql`, import.meta.url), "utf8");
it("M14.2 upgrades populated identities, isolates tenants and rolls back to 002", async () => {
  const db = new PGlite();
  const scalar = async (statement: string, params: unknown[] = []) => {
    const { rows } = await db.query<{ v: unknown }>(statement, params);
    return rows[0]?.v;
  };
  const count = (table: string) => scalar(`select count(*)::int v from mk.${table}`);
  try {
    await db.exec("create role mk_runtime nologin nobypassrls");
    for (const file of ["001_identity", "002_profile"]) await db.exec(sql(file));
    const a = String(await scalar("select mk.resolve_identity('synthetic','user_A') v"));
    await db.exec("update mk.users set display_name='A'");
    await db.exec(sql("003_domain"));
    expect(await scalar("select mk.resolve_identity('synthetic','user_A') v")).toBe(a);
    expect(
      await scalar("select count(*)::int v from pg_tables where schemaname='mk' and rowsecurity"),
    ).toBe(25);
    await db.exec(sql("fixtures/domain"));
    const ids = Object.fromEntries(
      (
        await db.query<{ key: string; id: string }>(`
 select display_name as key,id from mk.users union all select title,id from mk.listings
 union all select slug,id from mk.organizations union all select object_key,id from mk.document_versions
 union all select 'program-'||code,id from mk.programs`)
      ).rows.map((r) => [r.key, r.id]),
    );
    const asUser = async (name: string, mfa = false) => {
      await db.exec("reset role; set role mk_runtime");
      await db.query("select set_config('app.user_id',$1,false),set_config('app.mfa',$2,false)", [
        ids[name] ?? "",
        String(mfa),
      ]);
    };
    const apply = (file = "private-A1", position = "open", consent = true) =>
      scalar("select mk.submit_internal($1,1,'test-v1',$2,array[$3::uuid]) v", [
        ids[position],
        consent,
        ids[file],
      ]);
    await asUser("");
    expect(await count("listings")).toBe(3);
    expect(await count("documents")).toBe(0);
    await expect(apply()).rejects.toThrow();
    await asUser("A");
    await expect(
      db.query("insert into mk.student_profiles(user_id,campus_id,program_id) values ($1,$2,$3)", [
        a,
        ids.a,
        ids["program-b"],
      ]),
    ).rejects.toThrow();
    await db.query(
      "insert into mk.student_profiles(user_id,campus_id,program_id) values ($1,$2,$3)",
      [a, ids.a, ids["program-a"]],
    );
    await db.query("insert into mk.bookmarks(user_id,listing_id) values($1,$2)", [a, ids.open]);
    await db.query(
      "insert into mk.reminders(owner_id,listing_id,kind,due_at) values($1,$2,'apply',now()+interval '1 hour')",
      [a, ids.open],
    );
    await db.query(
      "insert into mk.reports(reporter_id,listing_id,category,details) values($1,$2,'Lainnya','Sample')",
      [a, ids.open],
    );
    await expect(
      db.query("insert into mk.reports(reporter_id,listing_id,category) values($1,$2,'Lainnya')", [
        a,
        ids.open,
      ]),
    ).rejects.toThrow();
    await expect(apply("private-A2")).rejects.toThrow();
    await expect(apply("private-B1")).rejects.toThrow();
    await expect(apply("private-A1", "open", false)).rejects.toThrow();
    for (const position of ["closed", "draft", "expired", "other"])
      await expect(apply("private-A1", position)).rejects.toThrow();
    expect(await count("applications")).toBe(0);
    await db.exec("reset role; alter table mk.outbox add constraint simulate_failure check(false)");
    await asUser("A");
    await expect(apply()).rejects.toThrow(/simulate_failure/);
    for (const t of ["applications", "status_events", "attachments"])
      expect(await count(t)).toBe(0);
    expect(await scalar("select state v from mk.reminders")).toBe("scheduled");
    await db.exec("reset role; alter table mk.outbox drop constraint simulate_failure");
    await asUser("A");
    const receipt = await apply();
    await expect(apply()).rejects.toThrow();
    expect(await scalar("select state v from mk.reminders")).toBe("cancelled");
    await db.exec("delete from mk.bookmarks");
    expect(await count("reminders")).toBe(0);
    expect(await count("applications")).toBe(1);
    await db.query("insert into mk.notes(owner_id,application_id,body) values($1,$2,'Private')", [
      a,
      receipt,
    ]);
    await db.exec("update mk.applications set archived_at=now()");
    const move = (version: number, status: string) =>
      scalar("select mk.advance($1,$2,$3) v", [receipt, version, status]);
    await expect(move(2, "offered")).rejects.toThrow();
    await expect(db.exec("update mk.applications set status='offered'")).rejects.toThrow();
    await expect(db.exec("delete from mk.status_events")).rejects.toThrow();
    await expect(db.query("select object_key from mk.document_versions")).rejects.toThrow();
    await expect(db.exec("update mk.document_versions set scan_state='ready'")).rejects.toThrow();
    for (const table of [
      "audit_events",
      "outbox",
      "request_keys",
      "ai_usage",
      "reviews",
      "partnerships",
      "assignments",
    ])
      await expect(count(table)).rejects.toThrow();
    for (const name of ["B", "C", "Recruiter", "Moderator", "Revoked", ""]) {
      await asUser(name);
      for (const table of [
        "notes",
        "applications",
        "attachments",
        "status_events",
        "reports",
        "student_profiles",
      ])
        expect(await count(table)).toBe(0);
      expect(
        await scalar("select count(*)::int v from mk.document_versions where owner_id=$1", [a]),
      ).toBe(0);
    }
    await asUser("B");
    await expect(
      db.query("insert into mk.notes(owner_id,application_id,body) values ($1,$2,'Foreign')", [
        ids.B,
        receipt,
      ]),
    ).rejects.toThrow();
    await expect(move(2, "withdrawn")).rejects.toThrow();
    const queue = () => db.query("select * from mk.report_queue($1)", [ids.a]);
    const external = await scalar(
      `insert into mk.applications(owner_id,kind,title_snapshot,company_snapshot,status)
      values($1,'external','Design','Studio','preparing') returning id v`,
      [ids.B],
    );
    expect(await scalar("select mk.advance($1,1,'submitted') v", [external])).toBe(2);
    expect(await scalar("select submitted_at is not null v from mk.applications")).toBe(true);
    await expect(db.query("select mk.advance($1,2,'accepted')", [external])).rejects.toThrow(
      /invalid transition/,
    );
    expect(await scalar("select version v from mk.applications")).toBe(2);
    await asUser("Moderator");
    expect((await queue()).rows).toHaveLength(0);
    await asUser("Other", true);
    expect((await queue()).rows).toHaveLength(0);
    await asUser("Moderator", true);
    const reports = (await queue()).rows;
    expect(reports).toHaveLength(1);
    expect(reports[0]).not.toHaveProperty("reporter_id");
    const candidates = async () =>
      (await db.query("select * from mk.candidate_list($1)", [ids.open])).rows;
    await db.exec(`reset role; insert into mk.memberships(user_id,org_id,org_kind,role,state)
      select u.id,o.id,o.kind,'recruiter','active' from mk.users u cross join mk.organizations o
      where u.display_name='Moderator' and o.slug='x'`);
    await asUser("Moderator", true);
    expect((await queue()).rows).toHaveLength(0);
    await asUser("Revoked");
    expect(await candidates()).toHaveLength(0);
    await expect(move(2, "screening")).rejects.toThrow();
    await asUser("Recruiter");
    expect(await candidates()).toEqual([
      {
        id: receipt,
        name: "A",
        program: "Program a",
        version: 2,
        stage: "submitted",
        files: [{ id: ids["private-A1"], kind: "cv", revision: 1 }],
      },
    ]);
    await expect(move(1, "screening")).rejects.toThrow(/stale/);
    expect(await move(2, "screening")).toBe(3);
    await expect(move(3, "withdrawn")).rejects.toThrow();
    await db.exec("reset role; update mk.partnerships set expires_at=now()-interval '1 second'");
    await asUser("Recruiter");
    expect(await candidates()).toHaveLength(0);
    await db.exec(
      "reset role; update mk.partnerships set expires_at=null; update mk.assignments set revoked_at=now()",
    );
    await asUser("Recruiter");
    expect(await candidates()).toHaveLength(0);
    await expect(move(3, "interview")).rejects.toThrow();
    await asUser("A");
    expect(await move(3, "withdrawn")).toBe(4);
    await expect(move(4, "accepted")).rejects.toThrow();
    expect(await scalar("select array_agg(seq order by seq) v from mk.status_events")).toEqual([
      1, 2, 3,
    ]);
    expect(await scalar("select revoked_at is not null v from mk.attachments")).toBe(true);
    await db.exec("reset role");
    expect(await count("outbox")).toBe(3);
    await expect(
      db.exec(`insert into mk.assignments(listing_id,membership_id)
      select l.id,m.id from mk.listings l cross join mk.memberships m where l.title='other' and m.role='recruiter'`),
    ).rejects.toThrow(/invalid assignment/);
    await expect(db.exec("update mk.document_versions set byte_size=5242881")).rejects.toThrow();
    await db.query("insert into mk.privacy_requests(owner_id,kind) values($1,'erase')", [a]);
    await expect(
      db.query("insert into mk.privacy_requests(owner_id,kind) values($1,'erase')", [a]),
    ).rejects.toThrow(/open_privacy/);
    await db.query(
      "insert into mk.notifications(user_id,event_key,type,resource_id) values ($1,'event','status',$2)",
      [a, receipt],
    );
    await asUser("B");
    expect(await count("privacy_requests")).toBe(0);
    expect(await count("notifications")).toBe(0);
    await asUser("A");
    expect(await count("privacy_requests")).toBe(1);
    expect(await count("notifications")).toBe(1);
    await db.exec("reset role");
    await db.exec("update mk.users set state='suspended' where display_name='A'");
    await asUser("A");
    expect(await count("notes")).toBe(0);
    await db.exec("reset role");
    await db.exec(sql("rollback/003_domain"));
    expect(await scalar("select mk.resolve_identity('synthetic','user_A') v")).toBe(a);
    expect(await scalar("select to_regclass('mk.applications') v")).toBeNull();
    await db.exec(sql("003_domain"));
    expect(await count("applications")).toBe(0);
  } finally {
    await db.close();
  }
}, 60000);
