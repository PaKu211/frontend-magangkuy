import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Entry } from "@mk/contracts/tracker";
import { groupKanban, mergeEntries, parseBackupJson, serializeBackup } from "./backup";

const sampleEntry = (overrides: Partial<Entry> = {}): Entry => ({
  id: "job-1",
  title: "Frontend Intern",
  company: "Orbit Digital",
  logo: 0,
  city: "Jakarta",
  mode: "Hybrid",
  version: 2,
  archived: false,
  history: [
    { seq: 1, stage: "preparing", at: "2026-12-20T03:00:00.000Z" },
    { seq: 2, stage: "submitted", at: "2026-12-21T04:00:00.000Z" },
  ],
  notes: [{ id: "n1", body: "Siapkan demo proyek", updated: "2026-12-21T04:00:00.000Z" }],
  ...overrides,
});

describe("backup JSON serialization and validation", () => {
  it("round-trips valid backup payloads including external safe coverImage", () => {
    const ext = sampleEntry({
      id: "ext-1",
      external: {
        source: "https://karir.contoh.id/magang",
        closesAt: "2027-01-10T17:00:00.000Z",
        zone: "Asia/Jakarta",
        coverImage: "https://cdn.contoh.id/cover.jpg",
      },
    });
    const text = serializeBackup([sampleEntry(), ext], "2026-12-24T00:00:00.000Z");
    const parsed = parseBackupJson(text);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.applications.length, 2);
    assert.equal(parsed.skipped, 0);
    assert.equal(parsed.applications[1]?.external?.coverImage, "https://cdn.contoh.id/cover.jpg");
  });

  it("rejects invalid JSON, wrong schema, empty list, and unsafe external links", () => {
    assert.equal(parseBackupJson("{oops").ok, false);
    assert.equal(parseBackupJson(JSON.stringify({ schema: 2, applications: [] })).ok, false);
    assert.equal(parseBackupJson(JSON.stringify({ schema: 1, applications: [] })).ok, false);
    const unsafe = sampleEntry({
      id: "bad-url",
      external: {
        source: "javascript:alert(1)",
        closesAt: null,
        zone: "Asia/Jakarta",
      },
    });
    assert.equal(parseBackupJson(JSON.stringify({ schema: 1, applications: [unsafe] })).ok, false);
  });

  it("skips duplicate IDs and merges cleanly without overwriting existing entries", () => {
    const existing = [sampleEntry({ id: "job-1", title: "Existing" })];
    const incoming = [
      sampleEntry({ id: "job-1", title: "Duplicate" }),
      sampleEntry({ id: "job-2", title: "New Role" }),
    ];
    const merged = mergeEntries(existing, incoming, "merge");
    assert.equal(merged.added, 1);
    assert.equal(merged.skipped, 1);
    assert.equal(merged.rows.length, 2);
    assert.equal(merged.rows.find((r) => r.id === "job-1")?.title, "Existing");
    assert.equal(mergeEntries(existing, incoming, "replace").rows.length, 2);
  });
});

describe("groupKanban", () => {
  it("groups entries accurately into the six stage columns", () => {
    const rows: Entry[] = [
      sampleEntry({
        id: "1",
        history: [{ seq: 1, stage: "preparing", at: "2026-12-20T00:00:00.000Z" }],
      }),
      sampleEntry({
        id: "2",
        history: [{ seq: 1, stage: "test", at: "2026-12-20T00:00:00.000Z" }],
      }),
      sampleEntry({
        id: "3",
        history: [{ seq: 1, stage: "rejected", at: "2026-12-20T00:00:00.000Z" }],
      }),
    ];
    const columns = groupKanban(rows);
    assert.equal(columns.find((c) => c.id === "preparing")?.items.length, 1);
    assert.equal(columns.find((c) => c.id === "review")?.items.length, 1);
    assert.equal(columns.find((c) => c.id === "closed")?.items.length, 1);
    assert.equal(columns.find((c) => c.id === "offered")?.items.length, 0);
  });
});
