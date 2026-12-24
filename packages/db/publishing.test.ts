import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

const sql = (name: string) => readFileSync(new URL(`${name}.sql`, import.meta.url), "utf8");
it("publishes without a partner account, isolates campuses and upgrades populated data reversibly", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role mk_runtime nologin nobypassrls");
    for (const name of ["001_identity", "002_profile"]) await db.exec(sql(name));
    await db.exec("insert into mk.users(display_name) values('A')");
    for (const name of ["003_domain", "fixtures/domain", "007_catalog", "014_campus_publishing"])
      await db.exec(sql(name));
    const ids = Object.fromEntries(
      (
        await db.query<{ name: string; id: string }>(
          "select display_name name,id from mk.users union all select slug,id from mk.organizations",
        )
      ).rows.map((r) => [r.name, r.id]),
    );
    await db.exec(
      "insert into mk.memberships(user_id,org_id,org_kind,role,state) select u.id,o.id,o.kind,'campus_admin','active' from mk.users u,mk.organizations o where u.display_name='Moderator' and o.slug='a'",
    );
    const asUser = async (name: string, role = "campus_admin", mfa = "true") => {
      await db.exec("reset role; set role mk_runtime");
      await db.query(
        "select set_config('app.user_id',$1,false),set_config('app.role',$2,false),set_config('app.mfa',$3,false)",
        [ids[name] ?? "", role, mfa],
      );
    };
    const publish = (input: object, key = crypto.randomUUID(), campus = ids.a) =>
      db.query<{ id: string; version: number }>(
        "select * from mk.publish_campus($1,$2,$3::jsonb)",
        [campus, key, JSON.stringify(input)],
      );
    const announcement = {
      kind: "announcement",
      title: "Informasi",
      body: "Teks sintetis",
      reason: "Disetujui",
    };
    for (const name of ["A", "Recruiter", "Other"]) {
      await asUser(name);
      await expect(publish(announcement)).rejects.toThrow();
    }
    await asUser("Moderator", "student");
    await expect(publish(announcement)).rejects.toThrow();
    await asUser("Moderator", "campus_admin", "false");
    await expect(publish(announcement)).rejects.toThrow();
    await asUser("Moderator");
    const key = crypto.randomUUID();
    const first = await publish(announcement, key);
    expect((await publish(announcement, key)).rows).toEqual(first.rows);
    await expect(publish({ ...announcement, title: "Berbeda" }, key)).rejects.toThrow();
    await expect(publish(announcement, crypto.randomUUID(), ids.b)).rejects.toThrow();
    const partner = await publish({
      kind: "company",
      name: "Mitra tanpa akun",
      reason: "Verifikasi manual",
    });
    const companyId = partner.rows[0]?.id;
    const listing = {
      kind: "listing",
      title: "Intern",
      companyId,
      description: "Tugas",
      requirements: "Syarat",
      city: "Jakarta",
      mode: "hybrid",
      sourceUrl: "https://example.org/apply",
      closesAt: "2099-01-01T00:00:00Z",
      reason: "Izin mitra",
    };
    await expect(publish({ ...listing, companyId: ids.y })).rejects.toThrow();
    await expect(
      publish({ ...listing, sourceUrl: "https://user:pass@example.org/" }),
    ).rejects.toThrow();
    await publish(listing);
    const context = await db.query<{ value: { companies: { id: string }[] }[] }>(
      "select mk.publishing_context() value",
    );
    expect(context.rows[0]?.value[0]?.companies.some((c) => c.id === companyId)).toBe(true);
    await asUser("A", "student", "false");
    expect((await db.query("select * from mk.public_announcements")).rows).toHaveLength(1);
    expect(
      (await db.query("select * from mk.published_catalog where title='Intern'")).rows,
    ).toHaveLength(1);
    await expect(db.query("select * from mk.publication_requests")).rejects.toThrow();
    await expect(
      db.query(
        "insert into mk.announcements(campus_id,author_id,title,body) values($1,$2,'X','Y')",
        [ids.a, ids.A],
      ),
    ).rejects.toThrow();
    await db.exec("reset role");
    expect(
      (await db.query("select * from mk.memberships where org_id=$1", [companyId])).rows,
    ).toHaveLength(0);
    expect(
      (await db.query("select * from mk.audit_events where action='campus.publish'")).rows,
    ).toHaveLength(3);
    await db.exec(sql("018_announcement_changes"));
    const correction = {
      id: first.rows[0]?.id,
      version: 1,
      title: "Judul baru",
      body: "Isi baru",
      reason: "Ralat",
      kind: "correct",
    };
    const change = (input: object, key = crypto.randomUUID()) =>
      db.query("select * from mk.change_announcement($1,$2,$3::jsonb)", [
        ids.a,
        key,
        JSON.stringify(input),
      ]);
    await asUser("Moderator", "campus_admin", "false");
    await expect(change(correction)).rejects.toThrow();
    await asUser("Other");
    await expect(change(correction)).rejects.toThrow();
    await asUser("Moderator");
    const correctionKey = crypto.randomUUID();
    expect((await change(correction, correctionKey)).rows).toEqual([
      { id: correction.id, version: 2 },
    ]);
    expect((await change(correction, correctionKey)).rows).toEqual([
      { id: correction.id, version: 2 },
    ]);
    await expect(change(correction)).rejects.toThrow();
    await change({ id: correction.id, version: 2, reason: "Tidak berlaku lagi", kind: "withdraw" });
    expect((await db.query("select * from mk.public_announcements")).rows).toHaveLength(0);
    await db.exec("reset role");
    await db.exec(sql("rollback/018_announcement_changes"));
    await db.exec("update mk.memberships set state='revoked' where role='campus_admin'");
    await asUser("Moderator");
    await expect(publish(announcement)).rejects.toThrow();
    await db.exec("reset role");
    await db.exec(sql("rollback/014_campus_publishing"));
    expect((await db.query("select * from mk.listings where title='Intern'")).rows).toHaveLength(1);
    await db.exec(sql("014_campus_publishing"));
  } finally {
    await db.close();
  }
}, 30000);
