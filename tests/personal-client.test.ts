import { afterEach, describe, expect, it, vi } from "vitest";
import { listingRoute } from "../apps/web/src/listing-route";
import {
  accountApplications,
  addPrivateNote,
  advanceExternal,
  applicationJournal,
  archiveApplication,
  moreBookmarks,
  publishCampus,
  readProfile,
  readWorkspace,
  saveProfile,
  setBookmark,
  trackExternal,
  uploadPrivatePdf,
} from "../apps/web/src/personal-client";

it("retains only a listing UUID between login and the workspace", () => {
  const id = "00000000-0000-4000-8000-000000000011";
  const uppercase = "ABCDEFAB-ABCD-4ABC-8ABC-ABCDEFABCDEF";
  expect(listingRoute("/masuk", uppercase)).toBe(`/masuk?lowongan=${uppercase}`);
  for (const path of ["/masuk", "/ruang-kerja"] as const) {
    expect(listingRoute(path, id)).toBe(`${path}?lowongan=${id}`);
    for (const value of [undefined, null, "", "-".repeat(36), `${id}&q=test`, `${id}#private`])
      expect(listingRoute(path, value)).toBe(path);
  }
});

const first = {
  data: {
    id: "00000000-0000-4000-8000-000000000001",
    displayName: "Mahasiswa Contoh",
    timezone: "Asia/Jakarta",
    memberships: [],
  },
  version: 1,
};
const second = { ...first, data: { ...first.data, id: "00000000-0000-4000-8000-000000000002" } };
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const signal = () => new AbortController().signal;
function setup() {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("window", { magangkuySession: vi.fn(async () => "synthetic-session") });
  return fetcher;
}
afterEach(() => vi.unstubAllGlobals());

describe("private profile transport", () => {
  it("prevents a stale publishing form from writing as another account", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValue(
      response({ userId: second.data.id, role: "campus_admin", mfa: true, campuses: [] }),
    );
    await expect(
      publishCampus(
        first.data.id,
        first.data.id,
        { kind: "announcement", title: "Info", body: "Sample", reason: "Approved" },
        crypto.randomUUID(),
        signal(),
      ),
    ).rejects.toMatchObject({ kind: "session" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[1]?.method).not.toBe("POST");
  });
  it("rejects absent sessions without issuing a request", async () => {
    const fetcher = setup();
    vi.stubGlobal("window", {});
    await expect(readProfile(signal())).rejects.toMatchObject({ kind: "session" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("validates responses and never treats a malformed profile as ready", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValue(response({ data: { displayName: "Incomplete" }, version: 1 }));
    await expect(readProfile(signal())).rejects.toMatchObject({ kind: "invalid" });
  });
  it("maps expired sessions separately from service failures", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValueOnce(response({}, 401)).mockResolvedValueOnce(response({}, 503));
    await expect(readProfile(signal())).rejects.toMatchObject({ kind: "session" });
    await expect(readProfile(signal())).rejects.toMatchObject({ kind: "service" });
  });
  it("prevents a stale account A form from mutating account B", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValue(response(second));
    await expect(
      saveProfile(first, { displayName: "Changed", timezone: "UTC" }, signal()),
    ).rejects.toMatchObject({ kind: "session" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[1]?.method).not.toBe("PATCH");
  });
  it("pins identity, passes the original version and disables private caching and redirects", async () => {
    const fetcher = setup();
    fetcher
      .mockResolvedValueOnce(response(first))
      .mockResolvedValueOnce(response({ ...first, version: 2 }));
    await expect(
      saveProfile(first, { displayName: "Changed", timezone: "UTC" }, signal()),
    ).resolves.toMatchObject({ version: 2 });
    const init = fetcher.mock.calls[1]?.[1];
    expect(init).toMatchObject({
      method: "PATCH",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    const headers = new Headers(init?.headers);
    expect(headers.get("If-Match")).toBe('"1"');
    expect(headers.get("Authorization")).toBe("Bearer synthetic-session");
    expect(JSON.parse(String(init?.body))).toEqual({ displayName: "Changed", timezone: "UTC" });
  });
  it("does not retry a conflicting mutation automatically", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValueOnce(response(first)).mockResolvedValueOnce(response({}, 412));
    await expect(
      saveProfile(first, { displayName: "Changed", timezone: "UTC" }, signal()),
    ).rejects.toMatchObject({ kind: "conflict" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("aborts requests while waiting for a session", async () => {
    const fetcher = setup();
    const controller = new AbortController();
    vi.stubGlobal("window", {
      magangkuySession: async () => {
        controller.abort();
        return "old";
      },
    });
    await expect(readProfile(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("keeps the profile usable when optional services are unavailable", async () => {
    const fetcher = setup();
    fetcher.mockResolvedValueOnce(response(first)).mockResolvedValue(response({}, 503));
    await expect(readWorkspace(signal())).resolves.toEqual({
      profile: first,
      applications: null,
      bookmarks: null,
      documents: null,
    });
  });
  it("closes the whole workspace if an optional request discovers session expiry", async () => {
    const fetcher = setup();
    fetcher
      .mockResolvedValueOnce(response(first))
      .mockResolvedValueOnce(response({}, 401))
      .mockResolvedValueOnce(response({ items: [] }));
    await expect(readWorkspace(signal())).rejects.toMatchObject({ kind: "session" });
  });
});

import { bridgeSession } from "../apps/web/src/session-bridge";

it("discards pending tokens when a session becomes inactive, switches back or unmounts", async () => {
  vi.stubGlobal("window", new EventTarget());
  const changed = vi.fn();
  window.addEventListener("magangkuy:session-changed", changed);
  let notify = () => {};
  const session = { id: "A", status: "active", getToken: async () => "synthetic" };
  const cleanup = bridgeSession({
    session,
    addListener(listener) {
      notify = listener;
      return () => {};
    },
  });
  expect(await window.magangkuySession?.()).toBe("synthetic");
  const pending = window.magangkuySession?.();
  session.status = "ended";
  expect(await pending).toBeNull();
  expect(await window.magangkuySession?.()).toBeNull();
  expect(changed).toHaveBeenCalledTimes(2);
  session.status = "active";
  notify();
  const switched = window.magangkuySession?.();
  session.id = "B";
  notify();
  session.id = "A";
  notify();
  expect(await switched).toBeNull();
  const last = window.magangkuySession?.();
  cleanup();
  expect(await last).toBeNull();
  expect(window.magangkuySession).toBeUndefined();
});

it("blocks bookmark and tracker writes from a previous account before mutation", async () => {
  const fetcher = setup().mockImplementation(async () => response(second));
  const id = first.data.id;
  const input = { title: "QA", company: "Contoh", status: "preparing" };
  for (const write of [
    () => applicationJournal(id, id, signal()),
    () => accountApplications(id, true, null, signal()),
    () => moreBookmarks(id, id, signal()),
    () => archiveApplication(id, id, 1, true, signal()),
    () => addPrivateNote(id, id, "Pribadi", crypto.randomUUID(), signal()),
    () => setBookmark(id, id, true, signal()),
    () => setBookmark(id, id, false, signal()),
    () => trackExternal(id, input, crypto.randomUUID(), signal()),
    () => advanceExternal(id, id, 1, "submitted", crypto.randomUUID(), signal()),
  ]) {
    await expect(write()).rejects.toMatchObject({ kind: "session" });
  }
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(Array(9).fill("/api/v1/me"));
  await expect(setBookmark(id, "../me", true, signal())).rejects.toMatchObject({ kind: "invalid" });
  await expect(
    trackExternal(id, { ...input, ownerId: id }, crypto.randomUUID(), signal()),
  ).rejects.toMatchObject({ kind: "invalid" });
  expect(fetcher).toHaveBeenCalledTimes(9);
});

it("F12 sends only valid PDFs to same-origin quarantine and rejects untrusted targets or switched sessions", async () => {
  const fetcher = setup();
  Object.assign(window, { location: { origin: "https://app.example.org" } });
  const file = new File(["%PDF-1.7\nsynthetic\n%%EOF"], "private.pdf", { type: "application/pdf" });
  const id = first.data.id;
  const version = {
    id,
    documentId: second.data.id,
    kind: "cv",
    size: file.size,
    revision: 1,
    state: "quarantine",
  };
  const path = `/api/v1/document-uploads/${id}`;
  const send = (input = file) =>
    uploadPrivatePdf(id, "cv", null, input, crypto.randomUUID(), signal());
  await expect(
    send(new File(["invalid"], "bad.pdf", { type: "application/pdf" })),
  ).rejects.toMatchObject({ kind: "invalid" });
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValueOnce(response(second));
  await expect(send()).rejects.toMatchObject({ kind: "session" });
  fetcher
    .mockResolvedValueOnce(response(first))
    .mockResolvedValueOnce(
      response({ version, uploadUrl: `https://other.example.org${path}` }, 201),
    );
  await expect(send()).rejects.toMatchObject({ kind: "invalid" });
  expect(fetcher).toHaveBeenCalledTimes(3);
  fetcher
    .mockResolvedValueOnce(response(first))
    .mockResolvedValueOnce(response({ version, uploadUrl: `https://app.example.org${path}` }, 201))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(response({ ...version, state: "blocked" }));
  await expect(send()).resolves.toMatchObject({ state: "blocked" });
  expect(fetcher.mock.calls[5]?.[0]).toBe(path);
  expect(fetcher.mock.calls[5]?.[1]).toMatchObject({
    body: new Uint8Array(await file.arrayBuffer()),
    method: "PUT",
    redirect: "error",
    credentials: "omit",
  });
  expect(fetcher.mock.calls[4]?.[1]?.body).not.toContain(file.name);
});
