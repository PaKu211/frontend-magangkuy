import { type ProfileResponse, profileInput } from "@mk/contracts";
import { useRef, useState } from "react";
import { PersonalClientError, readProfile, saveProfile } from "./personal-client";

type Props = {
  profile: ProfileResponse;
  signal: AbortSignal;
  invalidate: () => void;
};

export default function ProfileEditor({ profile, signal, invalidate }: Props) {
  const [current, setCurrent] = useState(profile);
  const [displayName, setName] = useState(profile.data.displayName);
  const [timezone, setZone] = useState(profile.data.timezone);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [conflict, setConflict] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const zoneRef = useRef<HTMLInputElement>(null);
  const lock = useRef(false);

  async function submit() {
    if (lock.current || (conflict && !reviewed)) return;
    const parsed = profileInput.safeParse({ displayName, timezone });
    if (!parsed.success) {
      const nameInvalid = parsed.error.issues.some((issue) => issue.path[0] === "displayName");
      setError(
        nameInvalid
          ? "Isi nama tampilan 1–160 karakter tanpa karakter kontrol."
          : "Gunakan zona waktu IANA yang valid, misalnya Asia/Jakarta.",
      );
      (nameInvalid ? nameRef : zoneRef).current?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    say("");
    try {
      const result = await saveProfile(current, parsed.data, signal);
      if (signal.aborted) return;
      setCurrent(result);
      setName(result.data.displayName);
      setZone(result.data.timezone);
      setConflict(false);
      setReviewed(false);
      say("Profil tersimpan di akunmu.");
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof PersonalClientError && ["session", "access"].includes(e.kind)) {
        invalidate();
        return;
      }
      if (e instanceof PersonalClientError && e.kind === "conflict") {
        setConflict(true);
        setReviewed(false);
        try {
          const latest = await readProfile(signal);
          if (signal.aborted) return;
          if (latest.data.id !== current.data.id) {
            invalidate();
            return;
          }
          setCurrent(latest);
          setReviewed(true);
        } catch (refreshError) {
          if (
            refreshError instanceof PersonalClientError &&
            ["session", "access"].includes(refreshError.kind)
          ) {
            invalidate();
            return;
          }
          if (!signal.aborted)
            setError("Versi terbaru belum dapat dimuat. Muat ulang ruang kerja sebelum menyimpan.");
        }
      } else {
        setError(
          "Penyimpanan belum terkonfirmasi. Isianmu tetap tersedia. Coba lagi untuk memeriksa versi akun.",
        );
      }
    } finally {
      lock.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="profileCard" aria-labelledby="profile-heading">
      <div className="profileHeading">
        <div>
          <p className="eyebrow">IDENTITAS PERSONAL</p>
          <h2 id="profile-heading">Profil mahasiswa</h2>
        </div>
        <span className="workspaceStatus">Tersimpan di akun</span>
      </div>
      <p className="workspaceFootnote">
        Nama tampilan dan zona waktu digunakan di ruang kerjamu. Keanggotaan kampus dikelola oleh
        petugas yang berwenang.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        aria-busy={busy}
      >
        <fieldset disabled={busy}>
          <label htmlFor="profile-name">Nama tampilan</label>
          <input
            id="profile-name"
            ref={nameRef}
            value={displayName}
            maxLength={160}
            autoComplete="nickname"
            aria-describedby={error ? "profile-error" : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <label htmlFor="profile-zone">Zona waktu</label>
          <input
            id="profile-zone"
            ref={zoneRef}
            list="profile-zones"
            value={timezone}
            maxLength={80}
            aria-describedby="zone-help"
            onChange={(event) => setZone(event.target.value)}
          />
          <datalist id="profile-zones">
            <option value="Asia/Jakarta">WIB</option>
            <option value="Asia/Makassar">WITA</option>
            <option value="Asia/Jayapura">WIT</option>
            <option value="UTC" />
          </datalist>
          <p id="zone-help" className="workspaceFootnote">
            WIB: Asia/Jakarta · WITA: Asia/Makassar · WIT: Asia/Jayapura. Zona sumber tenggat
            lowongan tetap berlaku.
          </p>
        </fieldset>
        {conflict && (
          <div className="profileConflict" role="alert">
            <h3>Profil berubah di sesi lain</h3>
            <p>Isianmu dipertahankan. Periksa versi terbaru sebelum menyimpan kembali.</p>
            {reviewed && (
              <>
                <p>
                  Versi terbaru: <strong>{current.data.displayName}</strong> ·{" "}
                  {current.data.timezone}
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setName(current.data.displayName);
                    setZone(current.data.timezone);
                    setConflict(false);
                    setReviewed(false);
                    setError("");
                  }}
                >
                  Gunakan versi terbaru
                </button>
              </>
            )}
          </div>
        )}
        {error && (
          <p id="profile-error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{message}</p>
        <button className="primary" type="submit" disabled={busy || (conflict && !reviewed)}>
          {busy ? "Menyimpan…" : conflict ? "Simpan isian saya setelah ditinjau" : "Simpan profil"}
        </button>
      </form>
    </section>
  );
}
