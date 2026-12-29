import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { discover } from "../tools/keenable.mjs";

const now = new Date("2026-10-01T00:00:00Z");
function config(t) {
  const dir = mkdtempSync(join(tmpdir(), "mk-budget-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return {
    KEENABLE_ENABLED: "true",
    KEENABLE_API_KEY: "synthetic",
    KEENABLE_LEDGER: join(dir, "test.sqlite"),
    KEENABLE_UNTIL: "2027-01-01",
    KEENABLE_MONTHLY_REQUESTS: "1",
  };
}
test("disabled, invalid, expired and private inputs make no calls", async (t) => {
  const env = config(t);
  let calls = 0;
  for (const override of [
    { KEENABLE_ENABLED: "false" },
    { KEENABLE_API_KEY: "" },
    { KEENABLE_UNTIL: "2026-10-01" },
    { KEENABLE_MONTHLY_REQUESTS: "0" },
    { KEENABLE_LEDGER: "" },
  ]) {
    await assert.rejects(discover("Data", { ...env, ...override }, () => calls++, now));
  }
  await assert.rejects(discover("a@example.org", env, () => calls++, now));
  assert.equal(calls, 0);
});
test("only public fields, HTTPS, no credentials, distinct sources and persistent monthly bound", async (t) => {
  const env = config(t);
  const job = { title: "Data", url: "https://example.org/jobs", snippet: "ignored" };
  let calls = 0;
  const send = async (url, args) => {
    calls++;
    assert.equal(url, "https://api.keenable.ai/v1/search");
    assert.equal(args.headers["X-API-Key"], "synthetic");
    assert.deepEqual(JSON.parse(args.body), { query: "lowongan magang Data", max_results: 5 });
    return Response.json({
      results: [
        job,
        job,
        { ...job, url: "javascript:void(0)" },
        { ...job, url: "https://user@example.org" },
        null,
      ],
    });
  };
  assert.deepEqual(await discover("Data", env, send, now), [{ title: "Data", sourceUrl: job.url }]);
  await assert.rejects(discover("Data", env, send, now));
  await discover("Data", env, send, new Date("2026-11-01"));
  assert.equal(calls, 2);
});
test("provider errors consume a slot without retry", async (t) => {
  const env = config(t);
  let calls = 0;
  const fail = async () => {
    calls++;
    return new Response(null, { status: 429 });
  };
  await assert.rejects(discover("Data", env, fail, now));
  await assert.rejects(discover("Data", env, fail, now));
  assert.equal(calls, 1);
});

test("uses provider allowance without a local cap, ledger or fixed expiry", async () => {
  const env = { KEENABLE_ENABLED: "true", KEENABLE_API_KEY: "synthetic" };
  let calls = 0;
  const send = async () => {
    calls++;
    return Response.json({ results: [] });
  };
  await discover("Data", env, send, now);
  await discover("Data", env, send, now);
  assert.equal(calls, 2);
});
