import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Files,
  Info,
  Lock,
  Mail,
  Mountain,
  User,
} from "lucide-react";
import { type FormEvent, useLayoutEffect, useState } from "react";
import {
  type AuthFieldErrors,
  type AuthMode,
  hasAuthErrors,
  passwordStrength,
  validateAuthForm,
} from "./login-validation";
import "./workspace.css";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthShell({
  back = "/jelajah",
  children,
  eyebrow = "RUANG MAHASISWA · ITTS",
}: {
  children: React.ReactNode;
  eyebrow?: string;
  back?: string;
}) {
  return (
    <main className="authPage">
      <header className="authHeader">
        <a className="authBrand" href="/jelajah" aria-label="Magangkuy, kembali ke jelajah">
          <Mountain aria-hidden="true" />
          <span>magangkuy</span>
        </a>
        <div className="authHeaderLinks">
          <a className="authGuide" href="/panduan">
            <BookOpen aria-hidden="true" />
            <span>Panduan</span>
          </a>
          <a className="authGuide" href="/beranda">
            <Compass aria-hidden="true" />
            <span>Beranda</span>
          </a>
        </div>
      </header>

      <div className="authLayout">
        <section className="authVisual" aria-labelledby="auth-heading">
          <img
            className="authVisualPhoto"
            src="/auth-study.jpg"
            alt=""
            referrerPolicy="no-referrer"
          />
          <div className="authVisualScrim" />
          <div className="authVisualContent">
            <p className="authVisualEyebrow">{eyebrow}</p>
            <h1 id="auth-heading">Satu pintu untuk perjalanan magangmu.</h1>
            <p className="authVisualIntro">
              Susun daftar lowongan incaran, simpan catatan penting, atur pengingat tenggat, dan
              siapkan versi dokumen lamaran dengan rapi.
            </p>
            <ul className="authFeatureList">
              <li>
                <span className="authFeatureIcon">
                  <Compass aria-hidden="true" />
                </span>
                <span>
                  <strong>Eksplorasi terarah</strong>
                  <small>Bandingkan hingga 3 posisi magang sekaligus</small>
                </span>
              </li>
              <li>
                <span className="authFeatureIcon">
                  <BriefcaseBusiness aria-hidden="true" />
                </span>
                <span>
                  <strong>Pelacakan tahap jelas</strong>
                  <small>Pisahkan bookmark dari lamaran yang benar-benar disiapkan</small>
                </span>
              </li>
              <li>
                <span className="authFeatureIcon">
                  <Files aria-hidden="true" />
                </span>
                <span>
                  <strong>Versi dokumen rapi</strong>
                  <small>Tautkan versi CV berbeda pada setiap posisi</small>
                </span>
              </li>
            </ul>
          </div>
        </section>

        <section className="authPanel" aria-label="Form masuk akun">
          <a className="authBack" href={back}>
            <ArrowLeft aria-hidden="true" />
            {back.includes("/lowongan/") ? "Kembali ke detail lowongan" : "Kembali ke Jelajah"}
          </a>
          {children}
        </section>
      </div>

      <footer className="authFooter">
        <span>Magangkuy · Institut Teknologi Tangerang Selatan</span>
        <div>
          <a href="/panduan">Bantuan & FAQ</a>
          <span aria-hidden="true">·</span>
          <a href="/ruang-kerja">Status akun</a>
        </div>
      </footer>
    </main>
  );
}

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [status, setStatus] = useState<{ kind: "info" | "provider"; message: string } | null>(null);

  useLayoutEffect(() => {
    document.title = `${mode === "signin" ? "Masuk" : "Daftar"} · Magangkuy`;
  }, [mode]);

  const strength = passwordStrength(password);

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrors({});
    setStatus(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateAuthForm({ mode, fullName, email, password });
    setErrors(nextErrors);
    if (hasAuthErrors(nextErrors)) {
      setStatus(null);
      return;
    }
    // Never store or fake authentication credentials in client state.
    setPassword("");
    setStatus({
      kind: "info",
      message:
        mode === "signin"
          ? "Format isian sudah valid. Layanan autentikasi akun belum terhubung pada pratinjau ini, sehingga tidak ada kata sandi yang dikirim atau disimpan. Lanjutkan ke ruang kerja lokal untuk mencoba seluruh alur."
          : "Format pendaftaran sudah valid. Pendaftaran akun nyata belum dibuka pada pratinjau ini. Kamu tetap dapat langsung menjelajahi lowongan dan mencatat lamaran di tab ini.",
    });
  }

  function handleGoogle() {
    setErrors({});
    setStatus({
      kind: "provider",
      message:
        "Masuk dengan Google menunggu konfigurasi penyedia identitas (Clerk). Sementara itu, gunakan ruang kerja contoh tanpa akun.",
    });
  }

  return (
    <AuthShell>
      <div className="authFormHead">
        <p className="authPanelKicker">
          {mode === "signin" ? "Selamat datang kembali" : "Akun mahasiswa"}
        </p>
        <h2>{mode === "signin" ? "Masuk ke Magangkuy" : "Buat akun baru"}</h2>
        <p className="authFormSub">
          {mode === "signin"
            ? "Masukkan email kampus dan kata sandi untuk melanjutkan."
            : "Lengkapi data singkat di bawah ini untuk memulai persiapan magang."}
        </p>
      </div>

      <div className="authSegmented" role="tablist" aria-label="Pilih mode akses">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={mode === "signin" ? "active" : ""}
          onClick={() => switchMode("signin")}
        >
          Masuk
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={mode === "signup" ? "active" : ""}
          onClick={() => switchMode("signup")}
        >
          Daftar
        </button>
      </div>

      <button type="button" className="authSsoBtn" onClick={handleGoogle}>
        <GoogleIcon />
        <span>{mode === "signin" ? "Lanjutkan dengan Google" : "Daftar dengan Google"}</span>
      </button>

      <div className="authDivider">
        <span>atau dengan email</span>
      </div>

      <form className="authForm" onSubmit={handleSubmit} noValidate>
        {mode === "signup" && (
          <div className="authField">
            <label htmlFor="auth-name">Nama lengkap</label>
            <div className={`authInputWrap${errors.fullName ? " hasError" : ""}`}>
              <User aria-hidden="true" />
              <input
                id="auth-name"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Contoh: Nadia Putri"
                value={fullName}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? "auth-name-error" : undefined}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.fullName) {
                    setErrors(({ fullName: _removed, ...rest }) => rest);
                  }
                }}
              />
            </div>
            {errors.fullName && (
              <p className="authFieldError" id="auth-name-error" role="alert">
                <AlertCircle aria-hidden="true" />
                {errors.fullName}
              </p>
            )}
          </div>
        )}

        <div className="authField">
          <label htmlFor="auth-email">Email mahasiswa</label>
          <div className={`authInputWrap${errors.email ? " hasError" : ""}`}>
            <Mail aria-hidden="true" />
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@itts.ac.id"
              value={email}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) {
                  setErrors(({ email: _removed, ...rest }) => rest);
                }
              }}
            />
          </div>
          {errors.email && (
            <p className="authFieldError" id="auth-email-error" role="alert">
              <AlertCircle aria-hidden="true" />
              {errors.email}
            </p>
          )}
        </div>

        <div className="authField">
          <div className="authLabelRow">
            <label htmlFor="auth-password">Kata sandi</label>
            {mode === "signin" && (
              <button
                type="button"
                className="authForgot"
                onClick={() =>
                  setStatus({
                    kind: "provider",
                    message:
                      "Pemulihan kata sandi akan tersedia setelah layanan akun kampus dihubungkan.",
                  })
                }
              >
                Lupa kata sandi?
              </button>
            )}
          </div>
          <div className={`authInputWrap${errors.password ? " hasError" : ""}`}>
            <Lock aria-hidden="true" />
            <input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder={mode === "signin" ? "Minimal 8 karakter" : "Minimal 8 karakter & angka"}
              value={password}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "auth-password-error" : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) {
                  setErrors(({ password: _removed, ...rest }) => rest);
                }
              }}
            />
            <button
              type="button"
              className="authEyeBtn"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
          {mode === "signup" && password.length > 0 && (
            <div className="authStrength" aria-live="polite">
              <div className="authStrengthBars" data-level={strength.level}>
                <span />
                <span />
                <span />
              </div>
              <small>Keamanan: {strength.label}</small>
            </div>
          )}
          {errors.password && (
            <p className="authFieldError" id="auth-password-error" role="alert">
              <AlertCircle aria-hidden="true" />
              {errors.password}
            </p>
          )}
        </div>

        <button type="submit" className="primary authSubmitBtn">
          <span>{mode === "signin" ? "Masuk ke akun" : "Buat akun sekarang"}</span>
          <ArrowRight aria-hidden="true" />
        </button>
      </form>

      {status && (
        <aside className={`authStatusBox ${status.kind}`} role="status" aria-live="polite">
          {status.kind === "info" ? (
            <CheckCircle2 aria-hidden="true" />
          ) : (
            <Info aria-hidden="true" />
          )}
          <div>
            <p>{status.message}</p>
            <a href="/beranda">
              Buka Beranda ruang contoh <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </aside>
      )}

      <aside className="authNotice">
        <Info aria-hidden="true" />
        <p>
          Pratinjau lokal belum terhubung ke server autentikasi. Jangan gunakan kata sandi asli;
          seluruh fitur jelajah dan pelacakan tetap bisa dicoba di tab ini.
        </p>
      </aside>
    </AuthShell>
  );
}
