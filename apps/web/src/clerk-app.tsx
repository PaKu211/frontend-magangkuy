import { ClerkProvider, SignIn, SignUp, UserButton, useAuth } from "@clerk/react";
import { Mountain } from "lucide-react";
import { useMemo } from "react";
import Account from "./account";
import Portal from "./portal";
import { client } from "./secure-api";
import "./portal.css";

function Session() {
  const { isLoaded, isSignedIn, sessionId, getToken } = useAuth();
  const api = useMemo(() => client(() => getToken()), [getToken]);
  if (!isLoaded)
    return (
      <p role="status" className="wrap">
        Memeriksa sesi…
      </p>
    );
  if (!isSignedIn)
    return (
      <main className="wrap signPage">
        <div>
          <a className="brand" href="/">
            <Mountain />
            magangkuy
          </a>
          <h1>Temukan magang dan pantau setiap tahapnya</h1>
          <p>
            Masuk dengan akunmu untuk membuka lowongan kampus, mengirim lamaran, atau mengelola
            rekrutmen perusahaan.
          </p>
          <a href="/perangkat">Buka agenda perangkat tanpa masuk</a>
        </div>
        {location.pathname === "/daftar" ? (
          <SignUp routing="hash" signInUrl="/masuk" forceRedirectUrl="/" />
        ) : (
          <SignIn routing="hash" signUpUrl="/daftar" forceRedirectUrl="/" />
        )}
      </main>
    );
  return (
    <div key={sessionId}>
      <header>
        <div className="wrap workspaceBar">
          <a className="brand" href="/">
            <Mountain />
            magangkuy
          </a>
          <a href="/perangkat">Agenda perangkat</a>
          <UserButton />
        </div>
      </header>
      {location.pathname.startsWith("/akun/kampus/") ? <Account api={api} /> : <Portal api={api} />}
    </div>
  );
}
export default function ClerkApp({ publishableKey }: { publishableKey: string }) {
  if (!/^pk_(test|live)_[a-zA-Z0-9_-]+$/.test(publishableKey))
    return <p role="alert">Konfigurasi akun belum tersedia.</p>;
  return (
    <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/masuk">
      <Session />
    </ClerkProvider>
  );
}
