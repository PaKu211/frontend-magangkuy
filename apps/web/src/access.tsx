import {
  ArrowRight,
  CloudCheck,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ApiError,
  call,
  clearEmailLink,
  dirty,
  emailLink,
  emailVerified,
  exportCopy,
  googleFailed,
  identity,
  listen,
  retrySync,
  switchSession,
  syncState,
  username,
} from "./cloud-store";
import { Modal } from "./panels";
import { StudentAlias } from "./student-alias";

const messages = {
  guest: "Pilihan tamu hanya disimpan di tab ini.",
  ready: "Data akun tersimpan.",
  saving: "Menyimpan perubahan…",
  failed: "Belum tersimpan. Periksa koneksi, lalu coba lagi.",
  large: "Data terlalu besar atau tidak valid. Periksa lampiran dan unduh salinan.",
  offline: "Koneksi akun terputus. Periksa koneksi sebelum melanjutkan.",
  expired: "Sesi berakhir. Unduh salinan sebelum memuat ulang dan masuk kembali.",
  changed: "Ada perubahan di perangkat lain. Muat ulang untuk melihatnya.",
  conflict:
    "Data di perangkat lain lebih baru. Unduh salinan perubahan lokal sebelum memuat ulang.",
};
type MailAction = "verify" | "reset" | "forgot" | "request";
function EmailForm({ action, back }: { action: MailAction; back: () => void }) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const title = {
    verify: "Konfirmasi email",
    reset: "Buat kata sandi baru",
    forgot: "Lupa kata sandi?",
    request: "Verifikasi email",
  }[action];
  const description = {
    verify:
      "Masukkan kata sandi akun yang meminta verifikasi. Abaikan tautan jika kamu tidak memintanya.",
    reset: "Gunakan 12–128 karakter. Setelah berhasil, semua perangkat harus masuk kembali.",
    forgot: "Masukkan alamat email yang sudah kamu verifikasi di menu Akun.",
    request: "Verifikasi alamat yang kamu daftarkan agar kamu bisa mengatur ulang kata sandi.",
  }[action];
  const success = {
    verify: "Email berhasil diverifikasi. Kamu sekarang bisa memulihkan kata sandi.",
    reset: "Kata sandi berhasil diubah. Silakan masuk kembali.",
    forgot:
      "Jika alamat sudah terverifikasi, periksa kotak masuk dan spam. Tautan berlaku 15 menit.",
    request:
      "Periksa email pendaftaran dan folder spam. Tautan berlaku 15 menit. Tunggu 90 detik sebelum meminta tautan baru.",
  }[action];
  const confirm = action === "verify" || action === "reset";
  return (
    <form
      className="passwordForm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || dirty()) return;
        const data = new FormData(e.currentTarget);
        if (action === "reset" && data.get("password") !== data.get("confirm")) {
          setMessage("Kedua kata sandi belum sama.");
          return;
        }
        setPending(true);
        setMessage("");
        try {
          await call("email", {
            action,
            id: identity(),
            token: confirm ? emailLink()?.token : undefined,
            email: data.get("email"),
            password: data.get("password"),
          });
          if (confirm) clearEmailLink();
          setDone(true);
        } catch (err) {
          const status = err instanceof ApiError ? err.status : 0;
          setMessage(
            status === 429
              ? "Terlalu banyak permintaan. Coba lagi sebentar."
              : status === 403
                ? "Tautan kedaluwarsa, sudah digunakan, atau kata sandi salah."
                : status === 422
                  ? "Periksa format email atau panjang kata sandi."
                  : "Email belum terkirim. Periksa alamat email dan coba lagi nanti.",
          );
        } finally {
          setPending(false);
        }
      }}
    >
      <h3>{title}</h3>
      {done ? (
        <p role="status">{success}</p>
      ) : (
        <>
          <p>{description}</p>
          {action === "forgot" && (
            <label>
              Email
              <input name="email" type="email" maxLength={254} autoComplete="email" required />
            </label>
          )}
          {confirm && (
            <label>
              {action === "reset" ? "Kata sandi baru" : "Kata sandi saat ini"}
              <input
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete={action === "reset" ? "new-password" : "current-password"}
                required
              />
            </label>
          )}
          {action === "reset" && (
            <label>
              Ulangi kata sandi baru
              <input
                name="confirm"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
          )}
          {message && <p role="alert">{message}</p>}
          <button type="submit" disabled={pending || dirty()} className="primary">
            {pending
              ? "Memproses…"
              : confirm
                ? action === "reset"
                  ? "Ubah kata sandi"
                  : "Konfirmasi email"
                : "Kirim tautan"}
          </button>
        </>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (done && confirm) location.reload();
          else back();
        }}
      >
        {done && confirm ? "Selesai" : "Kembali"}
      </button>
    </form>
  );
}

function PasswordForm({ attach = false, disabled }: { attach?: boolean; disabled: boolean }) {
  const [forgot, setForgot] = useState(false);
  const [signup, setSignup] = useState(attach);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const [clerk, setClerk] = useState(false);
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    if (!attach)
      void call("options", {})
        .then((r) => {
          setGoogle(r.google && !r.clerk);
          if (r.clerk) setSignup(false);
          setClerk(!!r.clerk);
        })
        .catch(() => {});
  }, [attach]);
  if (forgot) return <EmailForm action="forgot" back={() => setForgot(false)} />;
  return (
    <form
      className="passwordForm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || disabled || dirty()) return;
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        setPending(true);
        setMessage("");
        try {
          await call("password", {
            ...fields,
            action: attach ? "attach" : signup ? "signup" : "login",
            id: identity(),
          });
          if (signup)
            history.replaceState(null, "", location.pathname + location.search + "#verify-email");
          switchSession();
        } catch (err) {
          setPending(false);
          const status = err instanceof ApiError ? err.status : 0;
          setMessage(
            status === 409
              ? "Email atau nama pengguna sudah dipakai. Coba masuk atau pilih yang lain."
              : status === 429
                ? "Terlalu banyak percobaan. Tunggu satu menit."
                : status === 422
                  ? "Periksa email, nama pengguna dan panjang kata sandi."
                  : status === 403
                    ? attach
                      ? "Masuk ulang dulu, lalu tambahkan kata sandi dalam lima menit."
                      : "Email, nama pengguna atau kata sandi salah."
                    : "Koneksi terganggu. Silakan coba lagi.",
          );
        }
      }}
    >
      {!attach && (
        <>
          <h3>{signup ? "Buat akun" : "Selamat datang kembali"}</h3>
          <p>
            {signup
              ? "Simpan pilihan dan catatanmu di satu tempat."
              : "Masuk untuk membuka simpanan dan lamaranmu."}
          </p>
        </>
      )}
      {clerk && (
        <a className="clerkAction" href="/masuk-clerk">
          Masuk atau daftar dengan Clerk
        </a>
      )}
      {google && (
        <>
          <button
            type="button"
            disabled={disabled || pending}
            onClick={async () => {
              setPending(true);
              try {
                const result = await call("google", { action: "start" });
                location.assign(result.url);
              } catch {
                setMessage("Google belum tersedia. Coba lagi nanti.");
                setPending(false);
              }
            }}
          >
            <strong>G</strong> Lanjutkan dengan Google
          </button>
          <span className="or">atau</span>
        </>
      )}
      {signup ? (
        <>
          <label>
            Nama pengguna
            <input
              autoComplete="username"
              name="username"
              required
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,29}"
              title="3–30 karakter, diawali huruf atau angka. Boleh memakai titik, garis bawah dan tanda hubung."
            />
          </label>
          <label>
            Email
            <input autoComplete="email" type="email" name="email" required maxLength={254} />
          </label>
        </>
      ) : (
        <label>
          Email atau nama pengguna
          <input
            autoComplete="username"
            name="login"
            required
            maxLength={254}
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
      )}
      <label>
        Kata sandi
        <span className="pwBox">
          <input
            name="password"
            type={visible ? "text" : "password"}
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={12}
            maxLength={128}
            required
          />
          <button
            type="button"
            aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </span>
      </label>
      {signup && (
        <small>
          Gunakan 12–128 karakter. Verifikasi email di menu Akun untuk mengaktifkan pemulihan kata
          sandi.
        </small>
      )}
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={disabled || pending} type="submit">
        {pending ? "Sebentar…" : attach ? "Simpan cara masuk" : signup ? "Daftar" : "Masuk"}
      </button>
      {!signup && (
        <button
          className="toggleMode"
          type="button"
          disabled={pending || disabled}
          onClick={() => setForgot(true)}
        >
          Lupa kata sandi?
        </button>
      )}
      {!attach && !clerk && (
        <button
          type="button"
          className="toggleMode"
          disabled={pending || disabled}
          onClick={() => {
            setSignup(!signup);
            setMessage("");
            setVisible(false);
          }}
        >
          {signup ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
        </button>
      )}
    </form>
  );
}

export function Access() {
  const pilot = import.meta.env.VITE_CLERK_PILOT === "yes";
  const state = useSyncExternalStore(listen, syncState);
  const [mail, setMail] = useState<MailAction | undefined>(
    () =>
      emailLink()?.action ??
      (username() && !emailVerified() && location.hash === "#verify-email" ? "request" : undefined),
  );
  useEffect(() => {
    if (location.hash === "#verify-email")
      history.replaceState(null, "", location.pathname + location.search);
  }, []);
  const [open, setOpen] = useState(googleFailed() || !!mail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    googleFailed() ? "Login Google gagal atau dibatalkan. Silakan coba lagi." : "",
  );
  const [code, setCode] = useState("");
  const [link, showLink] = useState(false);
  const [deleting, confirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const id = identity();
  const [digest, setDigest] = useState("");
  const [canLink, setCanLink] = useState(false);
  useEffect(() => {
    if (open && id)
      void call("options", {})
        .then((r) => setCanLink(!!r.clerk))
        .catch(() => {});
  }, [open, id]);
  const warning = !["guest", "ready", "saving"].includes(state);
  async function run(action: "login" | "register" | "logout" | "pair" | "link" | "delete") {
    if (busy || dirty()) return;
    setBusy(true);
    setError("");
    try {
      if (action === "logout" || action === "delete" || action === "pair") {
        const result = await call(action, { id });
        if (action === "pair") {
          setCopied(false);
          setCode(result.code);
          return;
        }
      } else {
        const { startAuthentication, startRegistration, browserSupportsWebAuthn } = await import(
          "@simplewebauthn/browser"
        );
        if (!browserSupportsWebAuthn()) {
          setError(
            "Browser ini belum mendukung passkey. Coba browser terbaru dengan kunci layar aktif.",
          );
          return;
        }
        const optionsJSON = await call("start", {
          action,
          ...(action === "link" ? { code: code.trim() } : {}),
        });
        const response =
          action === "login"
            ? await startAuthentication({ optionsJSON })
            : await startRegistration({ optionsJSON });
        await call("finish", { response });
      }
      switchSession();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.status === 429
            ? "Terlalu banyak percobaan. Coba satu menit lagi."
            : e.status === 403
              ? action === "link"
                ? "Kode sudah digunakan atau kedaluwarsa. Buat kode baru."
                : id
                  ? "Keluar dan masuk kembali untuk memverifikasi akun."
                  : "Verifikasi gagal. Coba passkey yang terdaftar di situs ini."
              : "Layanan akun belum tersedia. Silakan coba lagi."
          : "Verifikasi belum selesai. Periksa kunci layar dan koneksi atau coba perangkat lain.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="accountTrigger"
        type="button"
        aria-haspopup="dialog"
        onClick={() => (pilot && !id ? location.assign("/masuk-clerk") : setOpen(true))}
      >
        {id ? <CloudCheck size={18} /> : <UserRound size={18} />} {id ? "Akun" : "Masuk"}
      </button>
      {warning && (
        <div className="syncWarning" role="alert">
          {messages[state]}{" "}
          {dirty() && (
            <button type="button" onClick={exportCopy}>
              Unduh salinan
            </button>
          )}
          <button
            type="button"
            onClick={
              ["conflict", "expired", "large"].includes(state) ? () => location.reload() : retrySync
            }
          >
            {state === "failed" ? "Coba lagi" : "Muat ulang"}
          </button>
        </div>
      )}
      {open && (
        <Modal
          title={id ? "Akun saya" : "Akun Magangkuy"}
          close={() => {
            if (!busy) {
              setOpen(false);
              setMail(undefined);
              clearEmailLink();
              setError("");
              setCode("");
              showLink(false);
              confirmDelete(false);
              setCopied(false);
            }
          }}
        >
          <div className="panelbody accessPanel">
            {mail ? (
              <EmailForm
                action={mail}
                back={() => {
                  setMail(undefined);
                  clearEmailLink();
                }}
              />
            ) : id ? (
              <>
                <CloudCheck aria-hidden="true" />
                <h3>{username() ?? "Magangkuy " + id.slice(0, 8)}</h3>
                <p role="status">{messages[state]}</p>
                <p>
                  Simpanan, lamaran, catatan dan jadwal pengingat dapat dibuka di perangkat lain.
                  Gunakan cara masuk yang sama pada perangkat baru.
                </p>
                {!pilot && <StudentAlias id={id} />}
                {username() &&
                  (emailVerified() ? (
                    <>
                      <p>Email terverifikasi</p>
                      <button
                        type="button"
                        disabled={busy || dirty()}
                        onClick={async () => {
                          setBusy(true);
                          setDigest("");
                          try {
                            await call("digest", { id });
                            setDigest("Ringkasan dikirim ke email terverifikasi.");
                          } catch (e) {
                            setDigest(
                              e instanceof ApiError && e.status === 429
                                ? "Tunggu satu jam sebelum meminta ringkasan lagi."
                                : "Ringkasan belum terkirim. Coba lagi nanti.",
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Kirim ringkasan lamaran ke email saya
                      </button>
                      <small role="status">
                        {digest || "Hanya jumlah simpanan dan lamaran, tanpa isi catatan."}
                      </small>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || dirty()}
                      onClick={() => setMail("request")}
                    >
                      Verifikasi email
                    </button>
                  ))}
                {!pilot && canLink && !dirty() && (
                  <a className="clerkAction" href="/masuk-clerk">
                    Hubungkan Clerk
                  </a>
                )}
                {!pilot && !username() && (
                  <details>
                    <summary>Tambahkan email dan kata sandi</summary>
                    <PasswordForm attach disabled={busy || dirty()} />
                  </details>
                )}
                {!pilot && (
                  <button
                    type="button"
                    className="primary"
                    disabled={busy || dirty()}
                    onClick={() => run("pair")}
                  >
                    Hubungkan perangkat
                  </button>
                )}
                {code && (
                  <>
                    <p>
                      Buka Masuk → Gunakan kode perangkat di perangkat milikmu. Kode berlaku sekali
                      selama 5 menit dan memberi akses penuh. Jangan bagikan kepada orang lain.
                    </p>
                    <code>{code}</code>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(code);
                          setCopied(true);
                        } catch {
                          setError("Pilih dan salin kode secara manual.");
                        }
                      }}
                    >
                      <Copy size={16} />
                      {copied ? "Tersalin" : "Salin kode"}
                    </button>
                  </>
                )}
                <button type="button" onClick={exportCopy}>
                  Unduh data akun
                </button>
                <button type="button" disabled={busy || dirty()} onClick={() => run("logout")}>
                  Keluar
                </button>
                {!deleting ? (
                  <button
                    className="removeAccount"
                    type="button"
                    onClick={() => confirmDelete(true)}
                  >
                    Hapus akun
                  </button>
                ) : (
                  <>
                    <p>
                      Semua data akun dan akses di seluruh perangkat akan dihapus permanen. Unduh
                      data dahulu.
                    </p>
                    <button
                      className="removeAccount"
                      type="button"
                      disabled={busy || dirty()}
                      onClick={() => run("delete")}
                    >
                      Ya, hapus akun permanen
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                {!link && <PasswordForm disabled={busy} />}
                <details open={link || undefined}>
                  <summary>Cara masuk lainnya</summary>
                  {!link ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => run("login")}>
                        <KeyRound />
                        Masuk dengan passkey
                      </button>
                      <button type="button" disabled={busy} onClick={() => run("register")}>
                        Buat akun dengan passkey <ArrowRight />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          showLink(true);
                          setError("");
                        }}
                      >
                        Gunakan kode perangkat
                      </button>
                      <p>
                        Pilihan tamu tetap terpisah. Simpan passkey di pengelola yang tersinkron
                        atau hubungkan perangkat kedua. Tanpa keduanya, akun tidak bisa dipulihkan.
                      </p>
                    </>
                  ) : (
                    <>
                      <label>
                        Kode sekali pakai
                        <input
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          autoComplete="off"
                          maxLength={48}
                        />
                      </label>
                      <p>
                        Buat kode di menu Akun pada perangkat yang sudah masuk, lalu buat passkey di
                        sini.
                      </p>
                      <button
                        type="button"
                        className="primary"
                        disabled={busy || !code.trim()}
                        onClick={() => run("link")}
                      >
                        Buat passkey perangkat ini
                      </button>
                      <button type="button" disabled={busy} onClick={() => showLink(false)}>
                        Kembali
                      </button>
                    </>
                  )}
                </details>
              </>
            )}
            {busy && (
              <p role="status">
                <RefreshCw size={16} /> Menunggu verifikasi…
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
