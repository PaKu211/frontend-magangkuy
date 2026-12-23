export class SessionClientError extends Error {
  constructor(readonly kind: "session" | "network" | "service") {
    super(kind);
  }
}

export async function privateRequest(
  path: string,
  session: (() => Promise<string | null>) | undefined,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
) {
  let token: string | null;
  try {
    token = (await session?.()) ?? null;
  } catch {
    throw new SessionClientError("session");
  }
  if (!token) throw new SessionClientError("session");
  let response: Response;
  try {
    response = await fetcher(`/api/v1/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      ...(signal ? { signal } : {}),
    });
  } catch {
    throw new SessionClientError("network");
  }
  if (!response.ok) throw new SessionClientError(response.status === 401 ? "session" : "service");
  try {
    return await response.json();
  } catch {
    throw new SessionClientError("service");
  }
}
