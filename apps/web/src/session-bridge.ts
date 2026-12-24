import { sessionChanged } from "./personal-client";

type SessionProvider = {
  session:
    | {
        id: string;
        status: string;
        getToken(options?: { skipCache: boolean }): Promise<string | null>;
      }
    | null
    | undefined;
  addListener(listener: () => void): () => void;
};

export function bridgeSession(clerk: SessionProvider) {
  let activeId: string | null | undefined;
  let revision = 0;
  const invalidate = () => {
    revision++;
    window.dispatchEvent(new Event(sessionChanged));
  };
  const sync = () => {
    const current = clerk.session;
    const next = current?.status === "active" ? current.id : null;
    if (next !== activeId) {
      activeId = next;
      invalidate();
    }
    return next ? current : null;
  };
  const token = async (fresh = false) => {
    const current = sync();
    if (!current) return null;
    const started = revision;
    const value = await current.getToken(fresh ? { skipCache: true } : undefined);
    sync();
    return started === revision ? value : null;
  };
  window.magangkuySession = token;
  const unsubscribe = clerk.addListener(sync);
  sync();
  return () => {
    unsubscribe();
    if (window.magangkuySession === token) delete window.magangkuySession;
    invalidate();
  };
}
