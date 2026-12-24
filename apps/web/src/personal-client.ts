import {
  type ProfileInput,
  type ProfileResponse,
  profileInput,
  profileResponse,
} from "@mk/contracts";
import { workspaceApplicationPage, workspaceDocumentList } from "@mk/contracts/personal";
import {
  type Publication,
  portalAccess,
  publication,
  publicationReceipt,
  publishingContext,
} from "@mk/contracts/publishing";

declare global {
  interface Window {
    magangkuySession?: () => Promise<string | null>;
  }
}

export class PersonalClientError extends Error {
  constructor(readonly kind: "session" | "access" | "conflict" | "service" | "invalid") {
    super(kind);
  }
}

// The identity provider must emit this event before changing the active account.
export const sessionChanged = "magangkuy:session-changed";

async function session(signal: AbortSignal) {
  signal.throwIfAborted();
  const token = await window.magangkuySession?.();
  signal.throwIfAborted();
  if (!token) throw new PersonalClientError("session");
  return token;
}

async function request(
  path: string,
  token: string,
  signal: AbortSignal,
  init: RequestInit = {},
): Promise<unknown> {
  signal.throwIfAborted();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`/api/v1/${path}`, {
    ...init,
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  signal.throwIfAborted();
  if (!response.ok) {
    const kind =
      response.status === 401
        ? "session"
        : response.status === 403
          ? "access"
          : response.status === 412 || response.status === 409
            ? "conflict"
            : "service";
    throw new PersonalClientError(kind);
  }
  const body: unknown = await response.json();
  signal.throwIfAborted();
  return body;
}

function parse<T>(
  schema: { safeParse(body: unknown): { success: true; data: T } | { success: false } },
  body: unknown,
): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new PersonalClientError("invalid");
  return result.data;
}

export async function readProfile(signal: AbortSignal): Promise<ProfileResponse> {
  return parse(profileResponse, await request("me", await session(signal), signal));
}

export async function readPublishing(signal: AbortSignal) {
  return parse(publishingContext, await request("me/publishing", await session(signal), signal));
}

export async function readAccess(signal: AbortSignal) {
  return parse(portalAccess, await request("me/access", await session(signal), signal));
}

export async function publishCampus(
  userId: string,
  campus: string,
  input: Publication,
  key: string,
  signal: AbortSignal,
) {
  const body = parse(publication, input);
  const token = await session(signal);
  const context = parse(publishingContext, await request("me/publishing", token, signal));
  if (context.userId !== userId) throw new PersonalClientError("session");
  return parse(
    publicationReceipt,
    await request(`campuses/${encodeURIComponent(campus)}/publications`, token, signal, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body),
    }),
  );
}

export async function saveProfile(
  previous: ProfileResponse,
  input: ProfileInput,
  signal: AbortSignal,
): Promise<ProfileResponse> {
  const data = parse(profileInput, input);
  const token = await session(signal);
  // Pin one token to the check and mutation so a form from account A cannot update B.
  const active = parse(profileResponse, await request("me", token, signal));
  if (active.data.id !== previous.data.id) throw new PersonalClientError("session");
  return parse(
    profileResponse,
    await request("me", token, signal, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${previous.version}"` },
      body: JSON.stringify(data),
    }),
  );
}

export async function readWorkspace(signal: AbortSignal) {
  const token = await session(signal);
  const profile = parse(profileResponse, await request("me", token, signal));
  // Optional modules can be unavailable independently of the profile.
  const [applications, documents] = await Promise.allSettled([
    request("applications?kind=internal&limit=50", token, signal).then((body) =>
      parse(workspaceApplicationPage, body),
    ),
    request("documents", token, signal).then((body) => parse(workspaceDocumentList, body)),
  ]);
  signal.throwIfAborted();
  for (const result of [applications, documents]) {
    if (
      result.status === "rejected" &&
      result.reason instanceof PersonalClientError &&
      ["session", "access"].includes(result.reason.kind)
    )
      throw result.reason;
  }
  return {
    profile,
    applications: applications.status === "fulfilled" ? applications.value : null,
    documents: documents.status === "fulfilled" ? documents.value : null,
  };
}
