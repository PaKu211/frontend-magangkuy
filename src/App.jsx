import { useEffect, useState, useRef } from "react";
import {
  Bell,
  Search,
  Bookmark,
  ClipboardList,
  UserRound,
  ArrowLeft,
  LogOut,
  X,
} from "lucide-react";
import { Auth, Profile, Partner } from "./Account";
import { Explore, Detail, Review, Success, History } from "./Jobs";

async function request(action, payload) {
  const res = await fetch(
    "/api/" + action,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Magangkuy": "1" },
          body: JSON.stringify(payload),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok)
    throw Object.assign(new Error(result.error), { status: res.status });
  return result;
}
const routes = [
  ["jelajah", "Jelajah", Search],
  ["tersimpan", "Tersimpan", Bookmark],
  ["lamaran", "Lamaran", ClipboardList],
  ["profil", "Profil", UserRound],
];
export const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
export function Brand({ href = "#jelajah" }) {
  return (
    <a className="brand" href={href}>
      <svg viewBox="0 0 42 40" aria-hidden="true">
        <rect width="42" height="40" rx="13" fill="#09675d" />
        <path
          d="M8 28 16 13 21 23 27 12 35 28"
          fill="none"
          stroke="#fff"
          strokeWidth="4.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="28" cy="26" r="3.2" fill="#d6ef89" />
      </svg>
      magangkuy
    </a>
  );
}
export function Back({ href, label }) {
  return (
    <a className="back" href={"#" + href}>
      <ArrowLeft size={17} />
      {label}
    </a>
  );
}
export function Header({ data, page, act, source }) {
  const { user, notices } = data;
  const count = notices.filter((n) => !n.seen).length;
  return (
    <header className="top bar">
      <Brand href={user.partner ? "#mitra" : "#jelajah"} />
      {!user.partner && (
        <nav>
          {routes.map(([id, title, Icon]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={
                (page === "detail" || page === "tinjau"
                  ? source || "jelajah"
                  : page) === id
                  ? "page"
                  : undefined
              }
            >
              <Icon size={19} />
              {title}
              {id === "tersimpan" && data.saved.length > 0 && (
                <span className="count">{data.saved.length}</span>
              )}
            </a>
          ))}
        </nav>
      )}
      {user.partner ? (
        <button onClick={() => act("logout", {}, "masuk")}>
          <LogOut />
          Keluar
        </button>
      ) : (
        <>
          <a
            className="square"
            href="#notifikasi"
            aria-label={"Notifikasi, " + count + " belum dibaca"}
          >
            <Bell />
            {count > 0 && <i>{count}</i>}
          </a>
          <a
            className="avatar"
            href="#profil"
            aria-label={initials(user.name) + ", buka profil"}
          >
            {initials(user.name)}
          </a>
        </>
      )}
    </header>
  );
}
function Footer({ open }) {
  return (
    <footer>
      <span>© 2026 magangkuy</span>
      <span>Portal magang mahasiswa ITTS</span>
      <div className="row">
        {["Kebijakan privasi", "Bantuan"].map((label) => (
          <button className="link" key={label} onClick={() => open(label)}>
            {label}
          </button>
        ))}
      </div>
    </footer>
  );
}
function Modal({ title, close, code }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={close} aria-label={title}>
      <div className="bar">
        <h2>{title}</h2>
        <button aria-label="Tutup" onClick={close}>
          <X />
        </button>
      </div>
      {code ? (
        <>
          <p>
            Simpan kode ini untuk mengatur ulang kata sandi. Kode hanya
            ditampilkan sekali.
          </p>
          <strong>{code}</strong>
        </>
      ) : title === "Bantuan" ? (
        <p>
          Pilih Coba demo atau buat akun. Cari posisi di Jelajah, simpan
          lowongan, lalu unggah CV di Profil. Tinjau dokumen dan beri
          persetujuan sebelum mengirim. Status ada di Lamaran. Gunakan kode
          pemulihan dari pendaftaran jika lupa kata sandi.
        </p>
      ) : (
        <p>
          Ini proyek latihan. Gunakan data dan PDF contoh saja. Profil dan
          berkas disimpan di server aplikasi. Mitra yang menerima lamaran dapat
          membaca nama, email dan salinan berkas pada saat pengiriman. Mengganti
          berkas profil tidak menarik salinan yang sudah dikirim. Pengingat
          tampil di dalam aplikasi.
        </p>
      )}
    </dialog>
  );
}
const route = () => location.hash.slice(1) || "jelajah";
export default function App() {
  const [path, setPath] = useState(route);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, open] = useState("");
  const [busy, setBusy] = useState(false);
  const listPositions = useRef({});
  const [filter, filterBy] = useState({ q: "", field: "Semua", mode: "" });
  const version = useRef(0);
  const [key, id, source] = path.split("/");
  const user = data?.user;
  const page = user?.partner
    ? "mitra"
    : user
      ? ["masuk", "daftar", "pulih", "mitra"].includes(key)
        ? "jelajah"
        : key
      : key;
  const job = data?.jobs?.find((j) => j.id === Number(id));
  useEffect(() => {
    function change() {
      setMessage("");
      setPath(route());
      setError("");
      if (["jelajah", "tersimpan", "lamaran"].includes(key))
        listPositions.current[key] = window.scrollY;
      const target = route();
      if (key === "detail" && source === target)
        requestAnimationFrame(() =>
          window.scrollTo(0, listPositions.current[target] || 0),
        );
      else window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [key, source]);
  useEffect(() => {
    document.title = (user ? page : "Akun") + " · Magangkuy";
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [path, !!user]);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (busy) return;
      const v = version.current;
      try {
        const next = await request("state");
        if (active && v === version.current) setData(next);
      } catch {
        if (active)
          setError("Server tidak terhubung. Muat ulang untuk mencoba lagi.");
      }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [busy]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 3200);
      return () => clearTimeout(t);
    }
  }, [message]);
  async function act(action, payload = {}, next, notice) {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    version.current++;
    try {
      const result = await request(action, payload);
      if (result.url) {
        location.assign(result.url);
        return;
      }
      if (action === "logout") filterBy({ q: "", field: "Semua", mode: "" });
      setData(result);
      if (result.recovery) open({ code: result.recovery });
      if (next) location.hash = next;
      if (notice) setMessage(notice);
      return true;
    } catch (e) {
      if (e.status === 401 && action !== "login") setData({ user: null });
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const props = { data, act, job, page, filter, filterBy, source, busy };
  const screens = {
    jelajah: Explore,
    tersimpan: Explore,
    detail: Detail,
    tinjau: Review,
    berhasil: Success,
    lamaran: History,
    profil: Profile,
    mitra: Partner,
  };
  const Screen = Object.hasOwn(screens, page) ? screens[page] : null;
  return (
    <div className={"shell " + (!user ? "guest" : "page-" + page)}>
      {user && <Header {...props} />}
      <main tabIndex={-1} aria-busy={busy}>
        {!data ? (
          <p>Memuat Magangkuy…</p>
        ) : !user ? (
          <Auth key={page} {...props} />
        ) : page === "notifikasi" ? (
          <section className="panel stack inbox">
            <div className="bar">
              <h1>Notifikasi</h1>
              {data.notices.some((n) => !n.seen) && (
                <button onClick={() => act("read")}>Tandai dibaca</button>
              )}
            </div>
            {!data.notices.length && (
              <p>Belum ada pengingat atau perubahan status.</p>
            )}
            {data.notices.map((n) => (
              <div key={n.id} className="line notice">
                <Bell />
                {!n.seen && <span className="tag">Baru</span>} {n.message}
              </div>
            ))}
            <Back href="jelajah" label="Kembali ke Jelajah" />
          </section>
        ) : !Screen ||
          (["detail", "tinjau", "berhasil"].includes(page) && !job) ? (
          <Back
            href="jelajah"
            label="Halaman tidak ditemukan. Kembali ke Jelajah"
          />
        ) : (
          <Screen {...props} />
        )}
      </main>
      <Footer open={open} />
      {modal && (
        <Modal
          title={modal.code ? "Kode pemulihan" : modal}
          code={modal.code}
          close={() => open("")}
        />
      )}
      {(error || message) && (
        <div
          className={error ? "toast error" : "toast"}
          role={error ? "alert" : "status"}
        >
          {error || message}
          <button
            aria-label="Tutup pesan"
            onClick={() => {
              setError("");
              setMessage("");
            }}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
