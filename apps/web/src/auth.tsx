import { idID } from "@clerk/localizations";
import { ClerkProvider, SignIn, UserButton, useClerk, useSession, useUser } from "@clerk/react";
import { Info } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { AuthShell } from "./login-page";
import { bridgeSession } from "./session-bridge";
import "./workspace.css";

const localization = {
  ...idID,
  signIn: {
    ...idID.signIn,
    start: {
      ...idID.signIn?.start,
      title: "Masuk ke Magangkuy",
      titleCombined: "Masuk ke Magangkuy",
      subtitle: "Gunakan akun uji untuk melanjutkan.",
    },
  },
};

function SessionBridge({ children }: { children: ReactNode }) {
  const { isLoaded } = useUser();
  const clerk = useClerk();
  useLayoutEffect(() => bridgeSession(clerk), [clerk]);
  const privatePage =
    ["/ruang-kerja", "/portal", "/publikasi"].includes(location.pathname) ||
    location.pathname.startsWith("/akun/");
  if (privatePage && !isLoaded) return <p role="status">Memeriksa sesi akun…</p>;
  return children;
}

function SessionStatus() {
  const { session } = useSession();
  const [state, setState] = useState<"checking" | "verified" | "failed">("checking");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setState("checking");
    async function verify() {
      const token = await session?.getToken({ skipCache: attempt > 0 });
      if (!token) throw Error();
      const result = await fetch("/api/v1/session", {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (!result.ok || (await result.json()).verified !== true) throw Error();
      if (!controller.signal.aborted) setState("verified");
    }
    void verify().catch(() => {
      if (!controller.signal.aborted) setState("failed");
    });
    return () => controller.abort();
  }, [session, attempt]);
  return (
    <>
      <p role="status">
        {state === "verified"
          ? "Sesi Clerk terverifikasi oleh server."
          : state === "checking"
            ? "Memeriksa sesi di server…"
            : "Server belum dapat memverifikasi sesi."}
      </p>
      {state === "failed" && (
        <button type="button" onClick={() => retry((n) => n + 1)}>
          Coba lagi
        </button>
      )}
      <a href="/beranda">Buka beranda</a>
    </>
  );
}
function AccountAccess() {
  const { isLoaded, isSignedIn, user } = useUser();
  useLayoutEffect(() => {
    document.title = "Masuk · Magangkuy";
  }, []);
  return (
    <AuthShell eyebrow="RUANG UJI · ITTS">
      {!isLoaded ? (
        <p className="authLoading" role="status">
          Memuat layanan akun…
        </p>
      ) : isSignedIn ? (
        <div className="authSignedIn">
          <UserButton />
          <p className="authEyebrow">SESI AKTIF</p>
          <h2>Akun terhubung</h2>
          <p>Kelola sesi atau keluar melalui tombol profil.</p>
          {import.meta.env.MODE === "demo" ? (
            <SessionStatus key={user.id} />
          ) : (
            <>
              <a href="/ruang-kerja">Buka ruang kerja</a>
              <a href="/portal">Buka portal sesuai peran</a>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="authPanelKicker">Selamat datang</p>
          <SignIn routing="hash" fallbackRedirectUrl="/masuk" />
        </>
      )}
      <aside className="authNotice">
        <Info aria-hidden="true" />
        <p>
          {import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED === "true"
            ? "Gunakan data uji. Profil, simpanan, dan riwayat lamaran di ruang kerja tersimpan terpisah dari simulasi di tab ini."
            : "Gunakan akun uji. Masuk dengan Clerk tidak memindahkan data simulasi dari tab ini ke akunmu."}
        </p>
      </aside>
    </AuthShell>
  );
}

export default function Auth({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      localization={localization}
      publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY}
      signInUrl="/masuk"
      afterSignOutUrl="/masuk"
      signInFallbackRedirectUrl="/masuk"
      signUpFallbackRedirectUrl="/masuk"
      appearance={{
        variables: {
          colorPrimary: "#105d77",
          fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif',
          borderRadius: "0.75rem",
        },
      }}
    >
      <SessionBridge>{location.pathname === "/masuk" ? <AccountAccess /> : children}</SessionBridge>
    </ClerkProvider>
  );
}
