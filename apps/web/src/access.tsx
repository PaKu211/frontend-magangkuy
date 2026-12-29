import {
  ArrowRight,
  CloudCheck,
  Copy,
  Fingerprint,
  KeyRound,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import {
  ApiError,
  call,
  dirty,
  exportCopy,
  identity,
  listen,
  retrySync,
  switchSession,
  syncState,
} from "./cloud-store";
import { Modal } from "./panels";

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
export function Access() {
  const state = useSyncExternalStore(listen, syncState);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [link, showLink] = useState(false);
  const [deleting, confirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const id = identity();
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
        onClick={() => setOpen(true)}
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
              setError("");
              setCode("");
              showLink(false);
              confirmDelete(false);
              setCopied(false);
            }
          }}
        >
          <div className="panelbody accessPanel">
            {id ? (
              <>
                <CloudCheck aria-hidden="true" />
                <h3>Magangkuy {id.slice(0, 8)}</h3>
                <p role="status">{messages[state]}</p>
                <p>
                  Simpanan, lamaran, catatan dan jadwal pengingat dapat dibuka di perangkat lain.
                  Masuk dengan passkey yang sama atau hubungkan perangkat baru.
                </p>
                <button
                  type="button"
                  className="primary"
                  disabled={busy || dirty()}
                  onClick={() => run("pair")}
                >
                  Hubungkan perangkat
                </button>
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
                <Fingerprint aria-hidden="true" />
                <h3>Lanjutkan di perangkat mana pun</h3>
                <p>
                  Masuk untuk menyimpan lowongan, lamaran, catatan dan pengingat di akunmu. Gunakan
                  sidik jari, wajah atau PIN perangkat. Data biometrik tetap di perangkatmu.
                </p>
                {!link ? (
                  <>
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => run("login")}
                    >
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
                      Pilihan tamu tetap terpisah. Simpan passkey di pengelola yang tersinkron atau
                      hubungkan perangkat kedua. Tanpa keduanya, akun tidak bisa dipulihkan.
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
