import {
  ClerkProvider,
  SignInButton,
  SignUpButton,
  useAuth,
  useClerk,
  useUser,
} from "@clerk/react";
import { useCallback, useEffect, useState } from "react";
import {
  AuthContext,
  type AuthState,
  bindSession,
  disabledAuth,
  useLocalAuth,
} from "./session-context";

declare global {
  interface Window {
    magangkuySession?: () => Promise<string | null>;
  }
}

function SessionBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [error, setError] = useState("");
  const token = useCallback(async () => {
    try {
      const value = await getToken();
      if (!value && isSignedIn) throw new Error("Token sesi tidak tersedia.");
      setError("");
      return value;
    } catch {
      setError("Sesi tidak dapat dipulihkan. Masuk kembali atau coba lagi.");
      throw new Error("Session token unavailable");
    }
  }, [getToken, isSignedIn]);
  const logout = useCallback(async () => {
    try {
      await signOut();
      setError("");
    } catch {
      setError("Keluar belum terkonfirmasi. Periksa koneksi lalu coba lagi.");
      throw new Error("Sign out failed");
    }
  }, [signOut]);
  useEffect(() => {
    return bindSession(window, isLoaded && isSignedIn ? token : undefined);
  }, [isLoaded, isSignedIn, token]);
  const state: AuthState = {
    enabled: true,
    loaded: isLoaded,
    signedIn: !!isSignedIn,
    name: user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? undefined,
    error,
    token,
    logout,
    clearError: () => setError(""),
  };
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function LocalAuthProvider({ children }: { children: React.ReactNode }) {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (
    import.meta.env.DEV &&
    import.meta.env.VITE_CLERK_LOCAL_ENABLED === "true" &&
    typeof key === "string" &&
    key.startsWith("pk_test_")
  )
    return (
      <ClerkProvider publishableKey={key}>
        <SessionBridge>{children}</SessionBridge>
      </ClerkProvider>
    );
  return <AuthContext.Provider value={disabledAuth}>{children}</AuthContext.Provider>;
}

export function AuthControls() {
  const auth = useLocalAuth();
  if (!import.meta.env.DEV) return null;
  if (!auth.enabled)
    return (
      <section className="workspaceNotice" aria-labelledby="local-auth-title">
        <div>
          <h2 id="local-auth-title">Login lokal belum dikonfigurasi</h2>
          <p>Tambahkan key development Clerk ke .env.local. Tidak ada key yang disimpan di Git.</p>
        </div>
      </section>
    );
  if (!auth.loaded)
    return (
      <p className="workspaceState" role="status" aria-busy="true">
        Memeriksa sesi Clerk…
      </p>
    );
  return (
    <section className="workspaceNotice localAuth" aria-label="Sesi Clerk development">
      <div>
        <h2>{auth.signedIn ? "Sesi aktif" : "Belum masuk"}</h2>
        {auth.signedIn && <p>{auth.name ?? "Akun Clerk"}</p>}
        <p>Development lokal saja. Identitas ini belum otomatis menjadi UUID pengguna Magangkuy.</p>
        {auth.error && <p role="alert">{auth.error}</p>}
      </div>
      <div className="localAuthActions">
        {auth.signedIn ? (
          <button type="button" onClick={() => void auth.logout().catch(() => {})}>
            Keluar
          </button>
        ) : (
          <>
            <SignInButton mode="modal">
              <button type="button" className="primary" onClick={auth.clearError}>
                Masuk
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button type="button" onClick={auth.clearError}>
                Buat akun
              </button>
            </SignUpButton>
          </>
        )}
      </div>
    </section>
  );
}
