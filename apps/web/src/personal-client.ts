import {
  type ProfileInput,
  type ProfileResponse,
  profileInput,
  profileResponse,
} from "@mk/contracts";
import { accountInbox, reminderInput } from "@mk/contracts/account-reminders";
import { campusSummary, complaint, period, reportQueue } from "@mk/contracts/campus";
import { accountDashboard } from "@mk/contracts/dashboard";
import { checkPdf, type Kind, validateMeta } from "@mk/contracts/documents";
import {
  change,
  consent,
  type DraftChange,
  draftWorkspace,
  policy,
  portalReceipt,
  reviewQueue,
} from "@mk/contracts/partner";
import {
  applicationReceipt,
  archiveReceipt,
  eventInput,
  externalInput,
  identifier,
  noteInput,
  noteReceipt,
  uploadReservation,
  workspaceApplicationPage,
  workspaceBookmarkPage,
  workspaceDetail,
  workspaceDocument,
  workspaceDocumentList,
  workspaceHistory,
} from "@mk/contracts/personal";
import {
  type Publication,
  portalAccess,
  publication,
  publicationReceipt,
  publishingContext,
} from "@mk/contracts/publishing";

declare global {
  interface Window {
    magangkuySession?: (fresh?: boolean) => Promise<string | null>;
  }
}

export class PersonalClientError extends Error {
  constructor(readonly kind: "session" | "access" | "conflict" | "service" | "invalid") {
    super(kind);
  }
}

// The identity provider must emit this event before changing the active account.
export const sessionChanged = "magangkuy:session-changed";

async function session(signal: AbortSignal, fresh = false) {
  signal.throwIfAborted();
  const token = await window.magangkuySession?.(fresh);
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
  if (response.status === 204) return undefined;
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

export async function readAccess(signal: AbortSignal, fresh = false) {
  return parse(portalAccess, await request("me/access", await session(signal, fresh), signal));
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
  const token = await ownerToken(previous.data.id, signal);
  return parse(
    profileResponse,
    await request("me", token, signal, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${previous.version}"` },
      body: JSON.stringify(data),
    }),
  );
}

export async function ownerToken(userId: string, signal: AbortSignal, fresh = false) {
  const token = await session(signal, fresh);
  const active = parse(profileResponse, await request("me", token, signal));
  if (active.data.id !== userId) throw new PersonalClientError("session");
  return token;
}

export async function setBookmark(userId: string, id: string, save: boolean, signal: AbortSignal) {
  const path = `me/bookmarks/${parse(identifier, id)}`;
  const token = await ownerToken(userId, signal);
  const result = await request(path, token, signal, { method: save ? "PUT" : "DELETE" });
  if (result !== undefined) throw new PersonalClientError("invalid");
}

export async function trackExternal(
  userId: string,
  input: unknown,
  key: string,
  signal: AbortSignal,
) {
  const data = parse(externalInput, input);
  const token = await ownerToken(userId, signal);
  const result = await request("applications/external", token, signal, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": parse(identifier, key) },
    body: JSON.stringify(data),
  });
  const receipt = parse(applicationReceipt, result);
  if (receipt.data.status !== data.status) throw new PersonalClientError("invalid");
  return {
    ...receipt.data,
    version: receipt.version,
    title: data.title,
    company: data.company,
    kind: "external" as const,
  };
}

export async function advanceExternal(
  userId: string,
  id: string,
  version: number,
  toStatus: string,
  key: string,
  signal: AbortSignal,
) {
  const event = parse(eventInput, { toStatus });
  const token = await ownerToken(userId, signal);
  const result = await request(`applications/${parse(identifier, id)}/events`, token, signal, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": parse(identifier, key),
      "If-Match": `"${version}"`,
    },
    body: JSON.stringify(event),
  });
  const receipt = parse(applicationReceipt, result);
  if (
    receipt.data.id !== id ||
    receipt.data.status !== event.toStatus ||
    receipt.version <= version
  )
    throw new PersonalClientError("invalid");
  return { ...receipt.data, version: receipt.version };
}

export async function readInbox(userId: string, signal: AbortSignal) {
  const token = await ownerToken(userId, signal);
  return parse(accountInbox, await request("notifications", token, signal));
}
export async function saveReminder(
  userId: string,
  id: string | null,
  input: unknown,
  signal: AbortSignal,
) {
  const data = parse(reminderInput, input);
  if (Date.parse(data.dueAt) <= Date.now()) throw new PersonalClientError("invalid");
  const path = id ? `reminders/${parse(identifier, id)}` : "reminders";
  const token = await ownerToken(userId, signal);
  const result = await request(path, token, signal, {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return parse(identifier, (result as { id?: unknown } | null)?.id);
}
export async function updateInbox(
  userId: string,
  id: string,
  action: "cancel" | "read",
  signal: AbortSignal,
) {
  const target = parse(identifier, id);
  const token = await ownerToken(userId, signal);
  const result = await request(
    action === "read" ? `notifications/${target}/read` : `reminders/${target}`,
    token,
    signal,
    { method: action === "read" ? "PUT" : "DELETE" },
  );
  if (result !== undefined) throw new PersonalClientError("invalid");
}

export async function readAccountDashboard(userId: string, signal: AbortSignal) {
  const token = await ownerToken(userId, signal);
  return parse(accountDashboard, await request("me/dashboard", token, signal));
}

export async function accountApplications(
  userId: string,
  archived: boolean,
  cursor: string | null,
  signal: AbortSignal,
) {
  const token = await ownerToken(userId, signal);
  const path = `applications?archived=${archived}&limit=50${cursor ? `&cursor=${parse(identifier, cursor)}` : ""}`;
  return parse(workspaceApplicationPage, await request(path, token, signal));
}
export async function moreBookmarks(userId: string, cursor: string, signal: AbortSignal) {
  const token = await ownerToken(userId, signal);
  return parse(
    workspaceBookmarkPage,
    await request(`me/bookmarks?limit=50&cursor=${parse(identifier, cursor)}`, token, signal),
  );
}
export async function applicationJournal(userId: string, id: string, signal: AbortSignal) {
  const path = `applications/${parse(identifier, id)}`;
  const token = await ownerToken(userId, signal);
  const detail = parse(workspaceDetail, await request(path, token, signal));
  const history = parse(workspaceHistory, await request(`${path}/events`, token, signal));
  if (detail.data.id !== id || detail.version !== history.version)
    throw new PersonalClientError("conflict");
  return { ...detail.data, version: detail.version, events: history.items };
}
export async function addPrivateNote(
  userId: string,
  id: string,
  body: string,
  key: string,
  signal: AbortSignal,
) {
  const input = parse(noteInput, { body });
  const token = await ownerToken(userId, signal);
  return parse(
    noteReceipt,
    await request(`applications/${parse(identifier, id)}/notes`, token, signal, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": parse(identifier, key) },
      body: JSON.stringify(input),
    }),
  );
}
export async function archiveApplication(
  userId: string,
  id: string,
  version: number,
  archived: boolean,
  signal: AbortSignal,
) {
  const token = await ownerToken(userId, signal);
  const result = parse(
    archiveReceipt,
    await request(`applications/${parse(identifier, id)}`, token, signal, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${version}"` },
      body: JSON.stringify({ archived }),
    }),
  );
  if (
    result.data.id !== id ||
    Boolean(result.data.archivedAt) !== archived ||
    result.version <= version
  )
    throw new PersonalClientError("invalid");
}

export async function uploadPrivatePdf(
  userId: string,
  kind: Kind,
  documentId: string | null,
  file: File,
  key: string,
  signal: AbortSignal,
) {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    validateMeta(file.size, file.type);
    bytes = new Uint8Array(await file.arrayBuffer());
    checkPdf(bytes, file.size);
  } catch {
    throw new PersonalClientError("invalid");
  }
  const token = await ownerToken(userId, signal);
  const path = documentId
    ? `documents/${parse(identifier, documentId)}/versions`
    : "documents/uploads";
  const { version, uploadUrl } = parse(
    uploadReservation,
    await request(path, token, signal, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": parse(identifier, key) },
      body: JSON.stringify({ kind, mediaType: "application/pdf", bytes: file.size }),
    }),
  );
  const target = `document-uploads/${version.id}`;
  // Never forward the session or bytes to a URL supplied by the server.
  if (
    uploadUrl !== `${window.location.origin}/api/v1/${target}` ||
    version.kind !== kind ||
    version.size !== file.size ||
    version.state !== "quarantine" ||
    (documentId && version.documentId !== documentId)
  )
    throw new PersonalClientError("invalid");
  const result = await request(target, token, signal, {
    method: "PUT",
    headers: { "Content-Type": "application/pdf" },
    body: bytes,
  });
  if (result !== undefined) throw new PersonalClientError("invalid");
  const checked = parse(
    workspaceDocument,
    await request(`document-versions/${version.id}/confirm`, token, signal, { method: "POST" }),
  );
  if (
    checked.id !== version.id ||
    checked.documentId !== version.documentId ||
    checked.kind !== kind ||
    checked.revision !== version.revision ||
    checked.size !== version.size ||
    !["blocked", "ready"].includes(checked.state)
  )
    throw new PersonalClientError("invalid");
  return checked;
}

export async function readWorkspace(signal: AbortSignal) {
  const token = await session(signal);
  const profile = parse(profileResponse, await request("me", token, signal));
  // Optional modules can be unavailable independently of the profile.
  const [applications, documents, bookmarks] = await Promise.allSettled([
    request("applications?archived=false&limit=50", token, signal).then((body) =>
      parse(workspaceApplicationPage, body),
    ),
    request("documents", token, signal).then((body) => parse(workspaceDocumentList, body)),
    request("me/bookmarks?limit=50", token, signal).then((body) =>
      parse(workspaceBookmarkPage, body),
    ),
  ]);
  signal.throwIfAborted();
  for (const result of [applications, documents, bookmarks]) {
    if (
      result.status === "rejected" &&
      result.reason instanceof PersonalClientError &&
      ["session", "access"].includes(result.reason.kind)
    )
      throw result.reason;
  }
  return {
    profile,
    bookmarks: bookmarks.status === "fulfilled" ? bookmarks.value : null,
    applications: applications.status === "fulfilled" ? applications.value : null,
    documents: documents.status === "fulfilled" ? documents.value : null,
  };
}

export async function internalSubmission(
  profile: ProfileResponse,
  listingId: string,
  version: number,
  files: string[],
  confirmed: boolean,
  key: string,
  signal: AbortSignal,
) {
  const input = parse(consent, {
    listingId: parse(identifier, listingId),
    documentVersionIds: files.map((id) => parse(identifier, id)),
    consentVersion: policy,
    confirmed,
  });
  const token = await session(signal, true);
  const active = parse(profileResponse, await request("me", token, signal));
  if (active.data.id !== profile.data.id) throw new PersonalClientError("session");
  if (active.version !== profile.version) throw new PersonalClientError("conflict");
  return parse(
    portalReceipt,
    await request("applications/internal", token, signal, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "If-Match": `"${version}"`,
        "Idempotency-Key": parse(identifier, key),
      },
      body: JSON.stringify(input),
    }),
  );
}
export async function internalDecision(
  userId: string,
  id: string,
  version: number,
  toStatus: string,
  key: string,
  signal: AbortSignal,
) {
  const input = parse(change, { toStatus });
  const token = await ownerToken(userId, signal, true);
  const result = parse(
    portalReceipt,
    await request(`applications/${parse(identifier, id)}/events`, token, signal, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "If-Match": `"${version}"`,
        "Idempotency-Key": parse(identifier, key),
      },
      body: JSON.stringify(input),
    }),
  );
  if (result.id !== id || result.version <= version) throw new PersonalClientError("invalid");
  return { ...result, status: input.toStatus };
}

export async function reportIssue(userId: string, id: string, body: unknown, signal: AbortSignal) {
  const input = parse(complaint, body);
  const token = await ownerToken(userId, signal);
  const result = await request(`listings/${parse(identifier, id)}/reports`, token, signal, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parse(identifier, (result as { id?: unknown } | null)?.id);
}
export async function campusReports(userId: string, campus: string, signal: AbortSignal) {
  const token = await ownerToken(userId, signal, true);
  return parse(
    reportQueue,
    await request(`campuses/${parse(identifier, campus)}/queue`, token, signal),
  );
}
export async function resolveIssue(
  userId: string,
  id: string,
  version: number,
  reason: string,
  signal: AbortSignal,
) {
  const token = await ownerToken(userId, signal, true);
  const result = await request(`reports/${parse(identifier, id)}`, token, signal, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "If-Match": `"${version}"` },
    body: JSON.stringify({ reason }),
  });
  if (parse(identifier, (result as { id?: unknown } | null)?.id) !== id)
    throw new PersonalClientError("invalid");
}

export async function readCampusSummary(
  userId: string,
  campus: string,
  range: unknown,
  signal: AbortSignal,
) {
  const query = new URLSearchParams(parse(period, range));
  const token = await ownerToken(userId, signal, true);
  return parse(
    campusSummary,
    await request(`campuses/${parse(identifier, campus)}/summary?${query}`, token, signal),
  );
}

export async function listingWorkspace(
  userId: string,
  campus: string | undefined,
  signal: AbortSignal,
) {
  const token = await ownerToken(userId, signal, true);
  if (campus) {
    const response = await request(`campuses/${parse(identifier, campus)}/reviews`, token, signal);
    return {
      type: "reviews" as const,
      items: parse(reviewQueue, (response as { items?: unknown } | null)?.items),
    };
  }
  return {
    type: "drafts" as const,
    ...parse(draftWorkspace, await request("partner/drafts", token, signal)),
  };
}
export async function changeListing(userId: string, op: DraftChange, signal: AbortSignal) {
  const token = await ownerToken(userId, signal, true);
  const path =
    op.type === "create"
      ? "partner/listings"
      : op.type === "review"
        ? `campuses/${parse(identifier, op.campus)}/reviews`
        : `partner/listings/${parse(identifier, op.id)}${op.type === "submit" ? "/submit" : ""}`;
  const body =
    op.type === "review"
      ? { listingId: op.id, decision: op.decision, reason: op.reason }
      : op.type === "submit"
        ? {}
        : op.type === "edit"
          ? { data: op.data }
          : { data: op.data, org: op.org, campus: op.campus };
  return parse(
    portalReceipt,
    await request(path, token, signal, {
      method: op.type === "edit" ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...("key" in op ? { "Idempotency-Key": op.key } : {}),
        ...("version" in op ? { "If-Match": `"${op.version}"` } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
}
