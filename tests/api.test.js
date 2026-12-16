import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApi } from "../api.js";
import { date, exampleCV } from "../seed.js";
import { randomUUID } from "node:crypto";

async function setup(t) {
  const key = randomUUID();
  const api = createApi(":memory:", key);
  const server = createServer(api);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => {
    server.close();
    api.close();
  });
  function client() {
    let cookie = "";
    return async (action, payload, status = 200) => {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + action,
        {
          method: payload ? "POST" : "GET",
          headers: {
            cookie,
            "X-Magangkuy": "1",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );
      assert.equal(r.status, status, action);
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return r.headers.get("Content-Type").includes("pdf")
        ? r.text()
        : r.json();
    };
  }
  return { key, client };
}
test("Akun, sesi, kode pemulihan sekali pakai", async (t) => {
  const { client } = await setup(t),
    a = client(),
    b = client();
  const credentials = {
    email: "student@example.org",
    password: randomUUID(),
    name: "Mahasiswa",
  };
  const { recovery } = await a("register", credentials);
  await b("register", credentials, 400);
  await b("login", { ...credentials, password: randomUUID() }, 401);
  await b("login", credentials);
  const updated = { ...credentials, code: recovery, password: randomUUID() };
  await b("reset", updated);
  assert.equal((await a("state")).user, null);
  await a("reset", updated, 400);
  await a("login", credentials, 401);
  await a("login", updated);
  await a("logout", {});
  assert.equal((await a("state")).user, null);
});
test("Tersimpan, pengingat H-3/H-1, preferensi dan penutupan", async (t) => {
  const { client } = await setup(t),
    a = client();
  await a("demo", {});
  await a("save", { job: 1, value: true });
  await a("save", { job: 1, value: true });
  assert.equal((await a("state")).notices.length, 1);
  await a("profile", { name: "A", major: "TI", remind: false });
  assert.equal((await a("save", { job: 4, value: true })).notices.length, 1);
  assert.equal(
    (await a("profile", { name: "A", major: "TI", remind: true })).notices
      .length,
    2,
  );
  assert.ok((await a("read", {})).notices.every((n) => n.seen));
  await a("save", { job: 12, value: true }, 400);
  await a("save", { job: 1, value: false });
  assert.deepEqual((await a("state")).saved, [4]);
});
test("Persetujuan, pencegahan duplikat, hak unduh dan perubahan status", async (t) => {
  const { client, key } = await setup(t),
    student = client(),
    partner = client(),
    other = client();
  const { user } = await student("demo", {});
  await other("demo", {});
  await partner("partner", { key });
  const app = { job: 1, cv: user.cv, portfolio: null, consent: true };
  await student("apply", { ...app, consent: false }, 400);
  await student("apply", { ...app, job: 12 }, 400);
  await partner("download", { id: user.cv }, 403);
  const a = (await student("apply", app)).applications[0];
  await student("apply", app, 400);
  await other("download", { id: user.cv }, 403);
  const link = (await partner("download", { id: user.cv })).url.slice(5);
  await other(link, undefined, 403);
  await client()(link, undefined, 403);
  assert.match(await partner(link), /^%PDF/);
  await partner("status", { id: a.id, status: "Wawancara" });
  const s = await student("state");
  assert.equal(s.applications[0].status, "Wawancara");
  assert.equal(s.notices.length, 1);
  const external = (await student("apply", { ...app, job: 2 })).applications[0];
  await partner("status", { id: external.id, status: "Ditolak" }, 403);
  assert.equal((await partner("state")).applications.length, 1);
});
test("Publikasi, validasi PDF dan pemakaian ulang CV", async (t) => {
  const { client, key } = await setup(t),
    a = client(),
    p = client();
  await p("partner", { key });
  const form = {
    title: "Desain UI",
    field: "UI/UX",
    mode: "Hybrid",
    city: "Jakarta",
    published: date(),
    deadline: date(7),
    benefits: "Mentor",
    description: "Rancang",
    contact: "Tim",
  };
  for (const k of Object.keys(form))
    await p("publish", { ...form, [k]: "" }, 400);
  await p("publish", form);
  await a("register", {
    name: "A",
    email: "a@example.org",
    password: randomUUID(),
  });
  const job = (await a("state")).jobs.find((j) => j.title === form.title).id;
  const f = {
    kind: "cv",
    name: "CV.pdf",
    data: exampleCV().toString("base64"),
  };
  await a("upload", { ...f, data: "bm8=" }, 400);
  const cv = (await a("upload", f)).user.cv;
  const portfolio = (await a("upload", { ...f, kind: "portfolio" })).user
    .portfolio;
  await a("apply", { job, consent: true, cv, portfolio });
  await a("remove", { kind: "cv" });
  assert.equal((await p("state")).applications[0].cv, cv);
  await p("download", { id: portfolio });
});
