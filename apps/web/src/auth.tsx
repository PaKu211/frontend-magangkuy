import { idID } from "@clerk/localizations";
import { ClerkProvider, SignIn, UserButton, useClerk, useUser } from "@clerk/react";
import { Info } from "lucide-react";
import { type ReactNode, useLayoutEffect } from "react";
import { AuthShell } from "./login-page";
import { sessionChanged } from "./personal-client";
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

function SessionBridge() {
  const clerk = useClerk();
  useLayoutEffect(() => {
    let activeId: string | null | undefined;
    const sync = () => {
      const next = clerk.session?.id ?? null;
      if (next === activeId) return;
      window.dispatchEvent(new Event(sessionChanged));
      activeId = next;
    };
    const token = async () => {
      sync();
      const current = clerk.session;
      if (current?.status !== "active") return null;
      const value = await current.getToken();
      if (clerk.session?.id !== current.id) return null;
      return value;
    };
    window.magangkuySession = token;
    const unsubscribe = clerk.addListener(sync);
    sync();
    return () => {
      unsubscribe();
      window.dispatchEvent(new Event(sessionChanged));
      if (window.magangkuySession === token) delete window.magangkuySession;
    };
  }, [clerk]);
  return null;
}

function AccountAccess() {
  const { isLoaded, isSignedIn } = useUser();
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
          <a href="/ruang-kerja">Lihat kesiapan ruang kerja</a>
          <a href="/portal">Buka portal sesuai peran</a>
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
          Ini lingkungan pengujian. Profil, dokumen, dan pengajuan personal belum tersimpan melalui
          akun ini.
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
      <SessionBridge />
      {location.pathname === "/masuk" ? <AccountAccess /> : children}
    </ClerkProvider>
  );
}
