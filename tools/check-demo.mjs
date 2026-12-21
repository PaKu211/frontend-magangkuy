import assert from "node:assert/strict";

const origin = "https://magangkuy-staging.mlar.workers.dev";
let bytes = 0;
const samples = [];
async function read(path, expected = 200) {
  const start = performance.now();
  const response = await fetch(`${origin}/api/v1/${path}`, {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  assert.equal(response.status, expected);
  const data = await response.arrayBuffer();
  bytes += data.byteLength;
  if (path === "listings?limit=18") samples.push(performance.now() - start);
  return JSON.parse(new TextDecoder().decode(data));
}
assert.equal((await read("health")).status, "ok");
await read("documents", 404);
const first = await read("listings?limit=18");
const fixture = process.argv[2] === "--fixture";
assert.equal(first.persistent, !fixture);
if (fixture) {
  assert.equal(first.total, 12);
  assert.equal(first.items.length, 12);
  assert.equal(first.nextCursor, null);
  assert.equal((await read("listings?q=React")).total, 1);
} else {
  assert.equal(first.total, 24);
  assert.equal(first.items.length, 18);
  assert.ok(first.nextCursor);
  const second = await read(`listings?limit=18&cursor=${encodeURIComponent(first.nextCursor)}`);
  assert.equal(second.items.length, 6);
  assert.equal(new Set([...first.items, ...second.items].map((x) => x.id)).size, 24);
}
assert.equal(
  (await read(`listings/${encodeURIComponent(first.items[0].id)}`)).data.id,
  first.items[0].id,
);
for (let i = 0; i < 7; i++) assert.equal((await read("listings?limit=18")).persistent, !fixture);
samples.sort((a, b) => a - b);
console.log({
  fixture,
  requests: 12,
  bytes,
  catalogSamples: samples.length,
  medianMs: Math.round((samples[3] + samples[4]) / 2),
  maxMs: Math.round(samples.at(-1)),
});
