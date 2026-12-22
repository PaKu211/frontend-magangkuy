import { describe, expect, it, vi } from "vitest";
import { privateRequest, SessionClientError } from "../apps/web/src/session-client";
import { bindSession } from "../apps/web/src/session-context";

describe("private API session adapter", () => {
  it("uses a fresh Bearer token and does not persist it", async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer synthetic-a");
      expect(init?.cache).toBe("no-store");
      return Response.json({ items: [] });
    });
    await expect(privateRequest("documents", async () => "synthetic-a", fetcher)).resolves.toEqual({
      items: [],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("rejects missing or invalid sessions without making a request", async () => {
    const fetcher = vi.fn();
    await expect(privateRequest("documents", undefined, fetcher)).rejects.toMatchObject({
      kind: "session",
    });
    await expect(privateRequest("documents", async () => null, fetcher)).rejects.toMatchObject({
      kind: "session",
    });
    await expect(
      privateRequest(
        "documents",
        async () => {
          throw new Error("synthetic invalid session");
        },
        fetcher,
      ),
    ).rejects.toMatchObject({ kind: "session" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("recovers from a temporary token failure and keeps two owners separate", async () => {
    let attempt = 0;
    const recover = async () => {
      attempt += 1;
      if (attempt === 1) throw new Error("temporary");
      return "synthetic-a";
    };
    await expect(privateRequest("applications", recover)).rejects.toMatchObject({
      kind: "session",
    });
    const seen: string[] = [];
    const fetcher = async (_url: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return Response.json({ ok: true });
    };
    await privateRequest("applications", recover, fetcher);
    await privateRequest("applications", async () => "synthetic-b", fetcher);
    expect(seen).toEqual(["Bearer synthetic-a", "Bearer synthetic-b"]);
  });

  it("reports network, unauthorized, and malformed response errors distinctly", async () => {
    await expect(
      privateRequest(
        "documents",
        async () => "synthetic",
        async () => {
          throw new TypeError("offline");
        },
      ),
    ).rejects.toMatchObject({ kind: "network" });
    await expect(
      privateRequest(
        "documents",
        async () => "synthetic",
        async () => new Response(null, { status: 401 }),
      ),
    ).rejects.toMatchObject({ kind: "session" });
    await expect(
      privateRequest(
        "documents",
        async () => "synthetic",
        async () => new Response("{", { status: 200 }),
      ),
    ).rejects.toBeInstanceOf(SessionClientError);
  });

  it("removes the in-memory session bridge on logout without clearing a newer session", async () => {
    const target: { magangkuySession?: () => Promise<string | null> } = {};
    const first = async () => "synthetic-a";
    const second = async () => "synthetic-b";
    const cleanupFirst = bindSession(target, first);
    expect(target.magangkuySession).toBe(first);
    bindSession(target, second);
    cleanupFirst();
    expect(target.magangkuySession).toBe(second);
    bindSession(target);
    expect(target.magangkuySession).toBeUndefined();
  });
});
