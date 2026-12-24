import { idID } from "@clerk/localizations";
import { ClerkProvider, SignIn, UserButton, useClerk, useUser } from "@clerk/react";
import { ArrowLeft, BookOpen, Compass, Mountain } from "lucide-react";
import { type ReactNode, useLayoutEffect } from "react";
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
    document.title = "Akun · Magangkuy";
  }, []);
  return (
    <main className="authPage">
      <header className="authHeader">
        <a className="authBrand" href="/jelajah" aria-label="Magangkuy, kembali ke jelajah">
          <Mountain aria-hidden="true" />
          <span>magangkuy</span>
        </a>
        <a className="authGuide" href="/panduan">
          <BookOpen aria-hidden="true" />
          Panduan magang
        </a>
      </header>
      <div className="authLayout">
        <section className="authStory" aria-labelledby="auth-heading">
          <p className="authEyebrow">RUANG UJI · ITTS</p>
          <h1 id="auth-heading">
            Persiapkan langkah
            <br />
            magangmu.
          </h1>
          <p className="authIntro">
            Jelajahi peluang dan susun persiapan dengan lebih terarah. Gunakan akun uji selama
            layanan personal masih dikembangkan.
          </p>
          <div className="authHighlights">
            <div>
              <span className="authHighlightIcon">
                <Compass aria-hidden="true" />
              </span>
              <span>
                <strong>Temukan peluang</strong>
                <small>Jelajahi lowongan yang tersedia</small>
              </span>
            </div>
            <div>
              <span className="authHighlightIcon">
                <BookOpen aria-hidden="true" />
              </span>
              <span>
                <strong>Kenali alurnya</strong>
                <small>Lihat panduan persiapan magang</small>
              </span>
            </div>
          </div>
          <img className="authIllustration" src="/journey.svg" alt="" />
        </section>
        <section className="authPanel" aria-label="Form masuk">
          <a className="authBack" href="/jelajah">
            <ArrowLeft aria-hidden="true" />
            Kembali ke Jelajah
          </a>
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
            </div>
          ) : (
            <>
              <p className="authPanelKicker">Selamat datang</p>
              <SignIn routing="hash" fallbackRedirectUrl="/masuk" />
            </>
          )}
          <aside className="authNotice">
            <span aria-hidden="true">i</span>
            <p>
              Ini lingkungan pengujian. Profil, dokumen, dan pengajuan personal belum tersimpan
              melalui akun ini.
            </p>
          </aside>
        </section>
      </div>
      <footer className="authFooter">
        <span>Magangkuy · Institut Teknologi Tangerang Selatan</span>
        <a href="/panduan">Butuh bantuan?</a>
      </footer>
    </main>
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
          colorPrimary: "#1555b6",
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
