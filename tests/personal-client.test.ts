import { afterEach, describe, expect, it, vi } from "vitest";
import {
  publishCampus,
  readProfile,
  readWorkspace,
  saveProfile,
} from "../apps/web/src/personal-client";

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
