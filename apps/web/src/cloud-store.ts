const names = {
  "mk:example:saved:v1": "saved",
  "mk:applications:v1": "entries",
  "mk:reminders:v1": "reminders",
} as const;
type Key = keyof typeof names;
type Snapshot = {
  id: string;
  username?: string;
  emailVerified?: boolean;
  revision: number;
  data: Record<(typeof names)[Key], unknown[]>;
};
let account: Snapshot | null = null;
let status:
  | "guest"
  | "ready"
  | "saving"
  | "failed"
  | "conflict"
  | "offline"
  | "changed"
  | "expired"
  | "large" = "guest";
let generation = 0,
  confirmed = 0,
  sending = false;
const listeners = new Set<() => void>();
const signal = (next: typeof status) => {
  status = next;
  for (const notify of listeners) notify();
};
export const syncState = () => status;
export function listen(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
let mailLink: { action: "verify" | "reset"; token: string } | undefined;
export const emailLink = () => mailLink;
export const clearEmailLink = () => {
  mailLink = undefined;
};
export const emailVerified = () => account?.emailVerified;
let failedGoogle = false;
export const googleFailed = () => failedGoogle;
export const username = () => account?.username;
export const identity = () => account?.id;
export const dirty = () => generation !== confirmed;
export class ApiError extends Error {
  constructor(public status: number) {
    super(String(status));
  }
}
export async function call(path: string, data?: object) {
  const response = await fetch(`/api/v1/account/${path}`, {
    method: data ? "POST" : "GET",
    headers: { "X-Magangkuy-Action": "account", "Content-Type": "application/json" },
    ...(data ? { body: JSON.stringify(data) } : {}),
    credentials: "same-origin",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new ApiError(response.status);
  return response.json();
}
async function send() {
  if (!account || sending || !dirty() || status === "conflict" || status === "expired") return;
  sending = true;
  signal("saving");
  try {
    while (dirty()) {
      const version = generation;
      const result = await call("save", {
        id: account.id,
        revision: account.revision,
        ...account.data,
      });
      account.revision = result.revision;
      confirmed = version;
    }
    signal("ready");
  } catch (e) {
    const code = e instanceof ApiError ? e.status : 0;
    if (code === 401) {
      signal("expired");
      return;
    }
    signal(code === 409 ? "conflict" : code === 413 || code === 422 ? "large" : "failed");
  } finally {
    sending = false;
  }
}
export function getItem(key: Key) {
  if (!account) return sessionStorage.getItem(key);
  return JSON.stringify(account.data[names[key]]);
}
export function setItem(key: Key, value: string) {
  if (!account) {
    sessionStorage.setItem(key, value);
    return;
  }
  account.data[names[key]] = JSON.parse(value);
  generation++;
  void send();
}
export function exportCopy() {
  if (!account) return;
  const blob = new Blob(
    [
      JSON.stringify({
        schema: 1,
        applications: account.data.entries,
        saved: account.data.saved,
        reminders: account.data.reminders,
      }),
    ],
    { type: "application/json" },
  );
  const link = document.createElement("a");
  link.download = "magangkuy-cadangan.json";
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function retrySync() {
  if (dirty()) void send();
  else location.reload();
}
export async function initialize() {
  const result = new URLSearchParams(location.hash.slice(1));
  if (location.pathname === "/jelajah" && (result.has("verify") || result.has("reset"))) {
    history.replaceState(null, "", location.pathname);
    const action = result.has("verify") ? "verify" : "reset";
    mailLink = { action, token: result.get(action) ?? "" };
  } else if (location.pathname === "/jelajah" && (result.has("id_token") || result.has("error"))) {
    history.replaceState(null, "", location.pathname);
    try {
      if (!result.has("id_token")) throw Error();
      await call("google", { state: result.get("state"), credential: result.get("id_token") });
    } catch {
      failedGoogle = true;
    }
  }
  try {
    const state = await call("state");
    if (state.id) {
      account = state;
      signal("ready");
    }
  } catch {
    signal("offline");
  }
  async function check() {
    if (document.hidden || sending || !account) return;
    try {
      const state = await call("state");
      if (state.id !== account.id) {
        if (dirty()) return signal("expired");
        account = null;
        location.reload();
        return;
      }
      if (sending || dirty()) return;
      if (state.revision !== account.revision) signal("changed");
      else signal("ready");
    } catch {
      if (!dirty()) signal("offline");
    }
  }
  window.addEventListener("beforeunload", (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  window.addEventListener("online", retrySyncIfNeeded);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) void check();
  });
  if ("BroadcastChannel" in window)
    new BroadcastChannel("mk-session").onmessage = () => {
      if (dirty()) return signal("expired");
      account = null;
      location.reload();
    };
  if (account) setInterval(check, 60000);
}
function retrySyncIfNeeded() {
  if (status === "failed") void send();
}
export function switchSession() {
  if ("BroadcastChannel" in window) new BroadcastChannel("mk-session").postMessage("refresh");
  location.reload();
}
