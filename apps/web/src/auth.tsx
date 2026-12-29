import { idID } from "@clerk/localizations";
import {
  ClerkProvider,
  SignIn,
  SignUp,
  UserButton,
  useClerk,
  useSession,
  useUser,
} from "@clerk/react";
import { Info } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { catalogLink, listingId, listingRoute } from "./listing-route";
import { AuthShell } from "./login-page";
import { bridgeSession } from "./session-bridge";
import "./workspace.css";

const accountMode = import.meta.env.MODE === "account";
const registration = accountMode && location.pathname === "/daftar";
const selected = listingId(new URLSearchParams(location.search).get("lowongan"));
const login = listingRoute("/masuk", selected);
const signup = listingRoute("/daftar", selected);
const destination = accountMode
  ? ["/portal", "/publikasi", "/pengumuman"].includes(location.pathname) ||
    location.pathname.startsWith("/akun/")
    ? "/portal"
    : listingRoute("/ruang-kerja", selected)
  : "/masuk";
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
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  useLayoutEffect(() => bridgeSession(clerk), [clerk]);
  if (accountMode) {
    if (!isLoaded) return <p role="status">Memeriksa sesi akun…</p>;
    if (!isSignedIn) return <AccountAccess />;
    return (
      <div key={user.id}>
        <div className="demoBanner">
          <a href={listingRoute("/ruang-kerja", selected)}>Ruang pribadi</a> ·{" "}
          <a href="/portal">Portal organisasi</a> · Akun uji, gunakan data fiktif. <UserButton />
        </div>
        {user.emailAddresses.some((email) => email.verification.status === "verified") ? (
          children
        ) : (
          <p role="alert" className="wrap">
            Verifikasi email melalui menu profil untuk membuka ruang kerja.
          </p>
        )}
      </div>
    );
  }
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
      <a href="https://magangkuy-accounts.mlar.workers.dev/ruang-kerja">Buka ruang kerja pribadi</a>
      <a href="/beranda">Buka beranda demo</a>
    </>
  );
}
function AccountAccess() {
  const { isLoaded, isSignedIn, user } = useUser();
  useLayoutEffect(() => {
    document.title = registration ? "Daftar · Magangkuy" : "Masuk · Magangkuy";
  }, []);
  return (
    <AuthShell eyebrow="RUANG UJI · ITTS" back={accountMode ? catalogLink(selected) : "/jelajah"}>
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
              <a href={listingRoute("/ruang-kerja", selected)}>Buka ruang kerja</a>
              <a href="/portal">Buka portal sesuai peran</a>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="authPanelKicker">Selamat datang</p>
          {registration ? (
            <SignUp routing="hash" fallbackRedirectUrl={destination} />
          ) : (
            <SignIn routing="hash" fallbackRedirectUrl={destination} />
          )}
          {accountMode && (
            <a className="workspaceGuide" href={registration ? login : signup}>
              {registration ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
            </a>
          )}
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
      signInUrl={accountMode ? login : "/masuk"}
      afterSignOutUrl="/masuk"
      signInFallbackRedirectUrl={destination}
      signUpFallbackRedirectUrl={destination}
      {...(accountMode
        ? {
            signUpUrl: signup,
            signInForceRedirectUrl: destination,
            signUpForceRedirectUrl: destination,
          }
        : {})}
      appearance={{
        variables: {
          colorPrimary: "#105d77",
          fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif',
          borderRadius: "0.75rem",
        },
      }}
    >
      <SessionBridge>
        {!accountMode && location.pathname === "/masuk" ? <AccountAccess /> : children}
      </SessionBridge>
    </ClerkProvider>
  );
}
