import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../apps/web/public/", import.meta.url);
test("Relay publishes three independent peer profiles, exact origin policy and link URLs", async () => {
  const m = JSON.parse(await readFile(new URL("agent-manifest.json", root)));
  const n = JSON.parse(await readFile(new URL("relay.network.json", root)));
  assert.deepEqual(m.allowed_peers, ["http://127.0.0.1:3000"]);
  assert.equal(m.peer_policy.mode, "closed");
  const tools = n.tools.find((x) => x.name === "relay_guide").tools;
  assert.equal(tools.length, 5);
  assert.ok(tools.includes("evidence_review"));
  const reviewer = n.tools.find((x) => x.name === "evidence_review");
  assert.deepEqual(reviewer.tools, []);
  assert.match(reviewer.instructions, /unknown/);
  assert.equal(tools[0], "website_read_comparison");
  for (const [dir, name, weeks] of [
    ["planning-12", "planning_12", 12],
    ["planning-16", "planning_16", 16],
    ["employer-evidence", "employer_evidence", null],
  ]) {
    const p = JSON.parse(await readFile(new URL(`relay-peers/${dir}/agent-manifest.json`, root)));
    const net = JSON.parse(
      await readFile(new URL(`relay-peers/${dir}/${name}.network.json`, root)),
    );
    assert.equal(p.networks[0].name, name);
    assert.deepEqual(p.allowed_peers, []);
    assert.equal(p.peer_policy.mode, "closed");
    assert.match(net.tools[0].instructions, weeks ? new RegExp(`${weeks}-week`) : /sends nothing/);
    assert.match(net.tools[0].instructions, /not an academic requirement|nothing/);
  }
  const links = JSON.parse(await readFile(new URL("links.json", root)));
  assert.notEqual(m.networks[0].name, "relay");
  assert.equal(Object.keys(links.networks[m.networks[0].name]).length, 3);
});
test("read_comparison preserves usable UI evidence and reports missing or malformed data", async () => {
  const module = await import("../apps/web/public/relay-actions.js");
  let action;
  module.registerActions({
    register(x) {
      action = x;
    },
  });
  const old = globalThis.document;
  try {
    const evidence = {
      selected: [{ id: "x" }],
      selectedId: "x",
      selectedWeeks: 12,
      minimumWeeks: 16,
      simulationDate: "2026-12-27",
      supervision: "unknown",
      paidOptions: [{ id: "x", title: "Role", company: "Co", mode: "remote", durationWeeks: 12 }],
    };
    globalThis.document = { getElementById: () => ({ textContent: JSON.stringify(evidence) }) };
    assert.deepEqual(action.execute(), { ok: true, available: true, ...evidence });
    globalThis.document = { getElementById: () => null };
    assert.equal(action.execute().available, false);
    globalThis.document = { getElementById: () => ({ textContent: "{" }) };
    assert.equal(action.execute().available, false);
  } finally {
    globalThis.document = old;
  }
});

test("public URL generation binds every peer to that exact origin without broadening policy", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const dir = await mkdtemp(path.join(os.tmpdir(), "relay-pub-"));
  try {
    execFileSync(process.execPath, ["tools/relay-generate.mjs", dir], {
      env: { ...process.env, RELAY_PUBLIC_BASE: "https://relay.example/demo" },
    });
    const m = JSON.parse(await readFile(path.join(dir, "agent-manifest.json")));
    assert.deepEqual(m.allowed_peers, ["https://relay.example"]);
    const n = JSON.parse(await readFile(path.join(dir, "relay.network.json")));
    assert.ok(
      n.tools[0].tools
        .slice(1, -1)
        .every((u) => u.startsWith("https://relay.example/demo/relay-peers/")),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
