import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { samplePdf } from "../../apps/web/src/sample-pdf";

const digest = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

// Offline drill only. Discard the key and both synthetic snapshots after the test.
it("N05 restores an isolated database and private PDFs, replays deletion and checks RLS", async () => {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  async function seal(data: Uint8Array<ArrayBuffer>) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
    return { iv, ciphertext, hash: digest(data) };
  }
  async function open(copy: Awaited<ReturnType<typeof seal>>) {
    const data = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: copy.iv }, key, copy.ciphertext),
    );
    expect(digest(data)).toBe(copy.hash);
    return data;
  }
  const source = new PGlite();
  async function backup() {
    try {
      await source.exec(
        "CREATE ROLE mk_runtime NOLOGIN NOBYPASSRLS; CREATE ROLE mk_document_maintenance NOLOGIN NOBYPASSRLS",
      );
      for (const name of [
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
        "014_campus_publishing",
      ])
        await source.exec(readFileSync(new URL(`./${name}.sql`, import.meta.url), "utf8"));
      await source.exec(`INSERT INTO mk.users(display_name) VALUES ('A'),('B'),('Removed');
 INSERT INTO mk.identities(user_id,issuer,subject) SELECT id,'test',display_name FROM mk.users;`);
      const rows = (
        await source.query<{ id: string; name: string }>(
          "select id,display_name as name from mk.users order by display_name",
        )
      ).rows;
      const captured = Date.now();
      const objects = await Promise.all(
        rows.map(async (row, i) => ({ owner: row.id, copy: await seal(samplePdf("cv", i + 1)) })),
      );
      const db = await seal(new Uint8Array(await (await source.dumpDataDir()).arrayBuffer()));
      return { objects, db, rows, captured };
    } finally {
      await source.close();
    }
  }
  const snapshot = await backup();
  const [a, b, removed] = snapshot.rows;
  if (!a || !b || !removed) throw Error("Missing fixture");
  const incident = Date.now();
  const started = performance.now();
  const restored = new PGlite({ loadDataDir: new Blob([await open(snapshot.db)]) });
  try {
    const files = new Map<string, Uint8Array>();
    for (const { owner, copy } of snapshot.objects) files.set(owner, await open(copy));
    expect(files.size).toBe(3);
    const owners = async () =>
      (
        await restored.query<{ id: string }>(
          "select u.id from mk.users u join mk.identities i on i.user_id=u.id order by u.display_name",
        )
      ).rows.map((r) => r.id);
    expect(await owners()).toEqual([a.id, b.id, removed.id]);
    await expect(restored.query("delete from mk.users where id=$1", [removed.id])).rejects.toThrow(
      /foreign key/,
    );
    await restored.transaction(async (tx) => {
      await tx.query("delete from mk.identities where user_id=$1", [removed.id]);
      await tx.query("delete from mk.users where id=$1", [removed.id]);
    });
    files.delete(removed.id);
    expect(await owners()).toEqual([...files.keys()]);
    await restored.exec("SET ROLE mk_runtime");
    for (const id of [a.id, b.id, removed.id]) {
      const result = await restored.transaction(async (tx) => {
        await tx.query("select set_config('app.user_id',$1,true)", [id]);
        return (await tx.query<{ id: string }>("select id from mk.users")).rows;
      });
      expect(result).toEqual(id === removed.id ? [] : [{ id }]);
    }
    expect((await restored.query("select id from mk.users")).rows).toEqual([]);
    const restoreMs = Math.ceil(performance.now() - started);
    const ageMs = incident - snapshot.captured;
    console.log("N05 local", { restoreMs, ageMs, remaining: files.size });
    expect(restoreMs).toBeLessThanOrEqual(4 * 3600000);
    expect(ageMs).toBeLessThanOrEqual(24 * 3600000);
  } finally {
    await restored.close();
  }
}, 60000);
