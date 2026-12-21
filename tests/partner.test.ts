import { expect, it } from "vitest";
import { createApp } from "../apps/api/src/app";
import type { PartnerPort } from "../apps/api/src/partner";
import { actor, blank, seed } from "../apps/web/src/partner-store";
import {
  type Actor,
  candidates,
  execute,
  latest,
  type Operation,
  policy,
  type Workspace,
} from "../packages/contracts/partner";

const partner = actor(false);
const student = actor(true);
const mod: Actor = {
  id: "staff",
  role: "moderator",
  mfa: true,
  memberships: [],
  campus: "campus",
  docs: [],
};
const key = () => crypto.randomUUID();
const data = {
  ...blank(),
  title: "QA",
  city: "Bandung",
  pay: "Tanpa uang saku",
  description: "Uji aplikasi",
  requirements: "Teliti",
};
function application(): Extract<Operation, { type: "apply" }> {
  return {
    type: "apply",
    key: key(),
    version: 3,
    listingId: "design",
    consentVersion: policy,
    confirmed: true,
    documentVersionIds: ["sample"],
  };
}
it("T14 requires independent moderation after every material edit", () => {
  const draft = execute(seed(), partner, { type: "create", org: "karsa", data, key: key() });
  const id = draft.id;
  const pending = execute(draft.workspace, partner, {
    type: "submit",
    id,
    key: key(),
    version: 1,
  }).workspace;
  const review = {
    type: "review",
    key: key(),
    id,
    version: 2,
    decision: "published",
    reason: "",
  } as const;
  for (const user of [
    partner,
    { ...mod, mfa: false },
    { ...mod, campus: "other" },
    { ...mod, memberships: ["karsa"] },
  ]) {
    expect(() => execute(pending, user, review)).toThrow();
  }
  expect(() => execute(pending, mod, { ...review, decision: "returned" })).toThrow();
  const returned = execute(pending, mod, {
    ...review,
    decision: "returned",
    reason: "Lengkapi syarat",
  }).workspace;
  expect(returned.positions[0]?.reason).toBe("Lengkapi syarat");
  const live = execute(pending, mod, review).workspace;
  expect(live.positions[0]?.state).toBe("published");
  const edited = execute(live, partner, {
    type: "edit",
    id,
    version: 3,
    data: { ...data, requirements: "SQL" },
  }).workspace;
  expect(edited.positions[0]?.state).toBe("draft");
  expect(() => execute(edited, student, { ...application(), listingId: id, version: 4 })).toThrow();
  expect(() => execute(edited, partner, { type: "submit", id, version: 3, key: key() })).toThrow();
  expect(() =>
    execute(edited, partner, { type: "create", org: "ruang", data, key: key() }),
  ).toThrow();
});
it("T15 refuses invalid consent, unready or foreign files, suspended partners and expired vacancies", () => {
  const w = seed();
  for (const patch of [
    { confirmed: false },
    { consentVersion: "old" },
    { documentVersionIds: ["someone-else"] },
    { documentVersionIds: ["sample", "sample"] },
    { notes: "private" },
  ]) {
    expect(() => execute(w, student, { ...application(), ...patch } as Operation)).toThrow();
  }
  expect(() =>
    execute(
      w,
      { ...student, docs: student.docs.map((d) => ({ ...d, state: "blocked" })) },
      application(),
    ),
  ).toThrow();
  expect(() => execute(w, student, application(), Date.now() + 31 * 86400000)).toThrow();
  expect(() =>
    execute(
      { ...w, orgs: w.orgs.map((o) => ({ ...o, status: "suspended" })) },
      student,
      application(),
    ),
  ).toThrow();
  expect(w.submissions.some((s) => s.owner === student.id)).toBe(false);
});
it("T16 limits access to assigned staff and allows the owner alone to accept an offer", () => {
  const app = execute(seed(), student, application());
  const move = { type: "move", key: key(), version: 1, id: app.id, toStatus: "offered" } as const;
  expect(() => execute(app.workspace, student, move)).toThrow();
  expect(() => execute(app.workspace, partner, { ...move, toStatus: "withdrawn" })).toThrow();
  const offered = execute(app.workspace, partner, move).workspace;
  const accept = { ...move, key: key(), version: 2, toStatus: "accepted" } as const;
  expect(() => execute(offered, partner, accept)).toThrow();
  expect(() => execute(offered, { ...student, id: "stranger" }, accept)).toThrow();
  const done = execute(offered, student, accept).workspace;
  expect(() =>
    execute(done, student, { ...accept, key: key(), version: 3, toStatus: "withdrawn" }),
  ).toThrow();
  const first = done.submissions[0];
  if (!first) throw Error();
  Object.assign(first, { notes: ["secret"], archived: true });
  expect(latest(first)).toBe("accepted");
  const projection = candidates(done, partner, "design");
  expect(Object.keys(projection[0] ?? {}).sort()).toEqual([
    "files",
    "id",
    "name",
    "program",
    "stage",
    "version",
  ]);
  expect(() => candidates(done, { ...partner, memberships: [] }, "design")).toThrow();
  const revoked = { ...done, positions: done.positions.map((p) => ({ ...p, assigned: [] })) };
  expect(() => candidates(revoked, partner, "design")).toThrow();
  expect(() => execute(revoked, partner, move)).toThrow();
});
const env = {
  AUTH_ENABLED: "true",
  PARTNER_ENABLED: "true",
  APP_ORIGIN: "https://example.org",
  CLERK_ISSUER: "https://example.net",
};
function harness() {
  let w: Workspace = seed();
  w.outbox = [];
  w.submissions = [];
  let queue = Promise.resolve();
  const port: PartnerPort = {
    transaction(identity, _scope, run) {
      const task = queue.then(() => {
        const a = identity.subject === partner.id ? partner : student;
        const result = run(w, a, Date.now());
        w = result.workspace;
        return result.value;
      });
      queue = task.then(
        () => {},
        () => {},
      );
      return task;
    },
  };
  const api = createApp(
    async (subject) => ({ subject, issuer: env.CLERK_ISSUER }),
    undefined,
    undefined,
    undefined,
    port,
  );
  return { api, read: () => w };
}
it("T15 serializes concurrent HTTP submissions with matching and different keys into one receipt, event and notification", async () => {
  const { api, read } = harness();
  const path = "/api/v1/applications/internal";
  const payload = {
    listingId: "design",
    confirmed: true,
    consentVersion: policy,
    documentVersionIds: ["sample"],
  };
  const post = (id: string, body: unknown = payload) =>
    api.request(
      path,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer student",
          "Content-Type": "application/json",
          "Idempotency-Key": id,
          "If-Match": '"3"',
        },
        body: JSON.stringify(body),
      },
      env,
    );
  const id = key();
  const responses = await Promise.all([post(id), post(id), post(key())]);
  expect(responses.map((r) => r.status).sort()).toEqual([201, 201, 409]);
  const records = await Promise.all(responses.filter((r) => r.ok).map((r) => r.json()));
  expect(records[0]).toEqual(records[1]);
  expect(read().submissions).toHaveLength(1);
  expect(read().submissions[0]?.history).toHaveLength(1);
  expect(read().outbox).toHaveLength(1);
  expect((await post(id, { ...payload, listingId: "web" })).status).toBe(409);
  expect((await post(key(), { ...payload, owner: "other" })).status).toBe(422);
  const row = read().submissions[0];
  expect(row?.files[0]?.revision).toBe(1);
  const newer = { ...student, docs: student.docs.map((d) => ({ ...d, revision: 2, id: "v2" })) };
  if (!row) throw Error();
  const changed = execute(read(), newer, {
    type: "move",
    id: row.id,
    version: 1,
    key: key(),
    toStatus: "withdrawn",
  });
  expect(changed.workspace.submissions[0]?.files[0]?.revision).toBe(1);
  expect(candidates(changed.workspace, partner, "design")).toEqual([]);
});
it("T16 checks fresh assignment on every request and fails closed without auth or storage", async () => {
  const { api, read } = harness();
  const url = "/api/v1/partner/listings/design/candidates";
  const init = { headers: { Authorization: "Bearer recruiter" } };
  expect((await api.request(url)).status).toBe(401);
  expect((await createApp().request(url, init, env)).status).toBe(503);
  expect((await api.request(url, init, { ...env, PARTNER_ENABLED: "false" })).status).toBe(503);
  const r = await api.request(url, init, env);
  expect(r.status).toBe(200);
  expect(r.headers.get("Cache-Control")).toContain("no-store");
  for (const p of read().positions) p.assigned = [];
  expect((await api.request(url, init, env)).status).toBe(404);
});

it("T14 HTTP rejects impersonation, requires versions and never publishes on submit", async () => {
  const { api, read } = harness();
  function send(path: string, body: unknown, version?: number, method = "POST") {
    const headers: Record<string, string> = {
      Authorization: "Bearer recruiter",
      "Idempotency-Key": key(),
      "Content-Type": "application/json",
    };
    if (version) headers["If-Match"] = `"${version}"`;
    return api.request(
      `/api/v1/partner/listings${path}`,
      { method, headers, body: JSON.stringify(body) },
      env,
    );
  }
  expect((await send("", { org: "karsa", data, role: "moderator" })).status).toBe(422);
  const created = await send("", { org: "karsa", data });
  expect(created.status).toBe(201);
  expect(created.headers.get("ETag")).toBe('"1"');
  const path = `/${((await created.json()) as { id: string }).id}`;
  expect((await send(path, { data }, undefined, "PATCH")).status).toBe(428);
  expect((await send(path, { data }, 1, "PATCH")).status).toBe(200);
  expect((await send(`${path}/submit`, {}, 1)).status).toBe(412);
  expect((await send(`${path}/submit`, {}, 2)).status).toBe(200);
  expect(read().positions[0]?.state).toBe("pending");
});
