import assert from "node:assert/strict";
import test from "node:test";
import { snapshot } from "../tools/catalog-snapshot.mjs";
import { passed, services } from "../tools/check-services.mjs";

const clerk = async () => [{ label: "Clerk", ok: true }];
const healthy = async (url, options) => {
  assert.equal(options.credentials, "omit");
  assert.equal(options.redirect, "error");
  assert.equal(options.headers, undefined);
  return Response.json(
    url.includes("listings")
      ? { persistent: true, items: [{ id: "one", title: "Analis" }] }
      : { status: "ok" },
  );
};
test("publik tetap bisa diperiksa tanpa token, mode lengkap menolak pemeriksaan yang dilewati", async () => {
  const report = await services(healthy, clerk);
  assert.equal(passed(report, false), true);
  assert.equal(report.routing[0].ok, null);
  assert.equal(passed(report, true), false);
});
test("katalog kosong, duplikat, simulasi dan respons HTML gagal", async () => {
  const job = { id: "abc", title: "Desain" };
  for (const data of [
    { persistent: true, items: [] },
    { persistent: true, items: [job, job] },
    { persistent: false, items: [job] },
    null,
  ]) {
    const report = await services(
      async (url, opt) =>
        url.includes("listings")
          ? data
            ? Response.json(data)
            : new Response("html")
          : healthy(url, opt),
      clerk,
    );
    assert.equal(passed(report, false), false);
  }
});
test("token hanya untuk Cloudflare dan isi respons tidak masuk laporan", async () => {
  const report = await services(
    async (url, opt) => {
      if (!url.startsWith("https://api.cloudflare.com/")) return healthy(url, opt);
      assert.equal(opt.headers.Authorization, "Bearer synthetic-secret");
      return Response.json({ success: true, result: [{ name: "private-result" }] });
    },
    clerk,
    "synthetic-secret",
  );
  assert.equal(passed(report, true), true);
  assert.doesNotMatch(JSON.stringify(report), /synthetic-secret|private-result/);
});
test("galat jaringan tidak membocorkan detail", async () => {
  const report = await services(async () => {
    throw Error("private-error");
  }, clerk);
  assert.equal(passed(report, false), false);
  assert.doesNotMatch(JSON.stringify(report), /private-error/);
});

test("salinan lokal hanya memakai URL perekrut yang dikenali", () => {
  const job = {
    id: "00000000-0000-4000-8000-000000000011",
    title: "Analis",
    live: { url: "https://jobs.smartrecruiters.com/Grab/12345678" },
  };
  const input = { persistent: true, items: [job] };
  assert.deepEqual(snapshot(input).items, [job]);
  job.live.url = "https://example.org/Grab/12345678";
  assert.throws(() => snapshot(input));
  assert.throws(() => snapshot({ persistent: true, items: [] }));
});
