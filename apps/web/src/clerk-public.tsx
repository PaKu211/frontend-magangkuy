import { idID } from "@clerk/localizations";
import { ClerkProvider, SignIn, useClerk, useSession, useUser } from "@clerk/react";
import { useEffect, useState } from "react";
import { ApiError, call, identity } from "./cloud-store";

export default function ClerkAccess() {
  const [key, setKey] = useState<string>();
  useEffect(() => {
    void call("options", {})
      .then((r) => setKey(r.clerk || ""))
      .catch(() => setKey(""));
  }, []);
  return (
    <main className="clerkLogin">
      <a href="/jelajah">← Kembali ke Magangkuy</a>
      {key ? (
        <ClerkProvider
          publishableKey={key}
          localization={idID}
          signInUrl="/masuk-clerk"
          signInForceRedirectUrl="/masuk-clerk"
          signUpForceRedirectUrl="/masuk-clerk"
          afterSignOutUrl="/jelajah"
        >
          <Exchange />
        </ClerkProvider>
      ) : (
        <p role="status">{key === undefined ? "Memuat…" : "Layanan masuk belum tersedia."}</p>
      )}
    </main>
  );
}
function Exchange() {
  const { session, isLoaded } = useSession();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isLoaded) return <p>Memuat…</p>;
  const id = identity();
  if (!session)
    return (
      <>
        <p>
          {import.meta.env.VITE_CLERK_PILOT === "yes"
            ? "Gunakan akun uji. Login diproses Clerk Development. Data di sini terpisah dari akun utama."
            : id
              ? "Masuk dengan akun yang ingin kamu hubungkan."
              : "Sudah punya data Magangkuy? Masuk dengan cara lama lalu pilih Hubungkan Clerk agar datamu tetap tersedia."}
        </p>
        <SignIn routing="hash" withSignUp />
      </>
    );
  return (
    <>
      <h1>{id ? "Hubungkan akun" : "Masuk ke Magangkuy"}</h1>
      <p>{user?.primaryEmailAddress?.emailAddress ?? user?.fullName}</p>
      <p>
        {id
          ? "Identitas ini akan mendapat akses penuh ke simpanan dan lamaran akun yang sedang terbuka."
          : "Akun baru akan dibuat jika identitas ini belum terhubung. Email yang sama tidak menggabungkan data secara otomatis."}
      </p>
      <button
        type="button"
        disabled={busy}
        className="primary"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const token = await session.getToken({ skipCache: true });
            await call("clerk", { token, id, action: id ? "link" : "login" });
            await signOut({ redirectUrl: "/jelajah" }).catch(() => location.replace("/jelajah"));
          } catch (e) {
            setError(
              e instanceof ApiError && e.status === 409
                ? "Akun sudah terhubung. Gunakan akun asal."
                : "Masuk ulang dengan kedua akun dalam lima menit dan coba lagi.",
            );
            setBusy(false);
          }
        }}
      >
        {id ? "Konfirmasi penautan" : "Lanjutkan"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void signOut({ redirectUrl: "/masuk-clerk" })}
      >
        Ganti akun
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
