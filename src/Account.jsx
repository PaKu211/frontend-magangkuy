import { useState } from "react";
import {
  FileText,
  Upload,
  Trash2,
  LogOut,
  ArrowRight,
  Bell,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Compass,
  Download,
} from "lucide-react";
import Landscape from "./Landscape";
import { Brand, initials } from "./App";
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
export function Auth({ page, act, busy }) {
  const action =
    page === "daftar"
      ? "register"
      : page === "pulih"
        ? "reset"
        : page === "mitra"
          ? "partner"
          : "login";
  const login = action === "login",
    partner = action === "partner";
  const [show, toggle] = useState(false);
  const title = {
    login: "Selamat datang kembali",
    register: "Buat akun",
    reset: "Atur ulang kata sandi",
    partner: "Masuk sebagai mitra",
  }[action];
  return (
    <>
      <div className="auth">
        <section className="intro">
          <Brand href="#masuk" />
          <div className="pitch">
            <h2>
              Magang impian,
              <br />
              <em>selangkah lebih dekat.</em>
            </h2>
            <p>
              Jelajahi lowongan, kirim lamaran, dan pantau perkembangannya di
              satu tempat.
            </p>
          </div>
          <Landscape />
        </section>
        <section className="panel authbox">
          <h1>{title}</h1>
          <p>
            {partner
              ? "Khusus pengelola PT Nusantara Digital."
              : login
                ? "Masuk untuk melanjutkan pencarian magangmu."
                : "Gunakan data contoh untuk proyek latihan ini."}
          </p>
          <form
            className="stack"
            key={action}
            onSubmit={(e) => {
              e.preventDefault();
              act(action, values(e), partner ? "mitra" : "jelajah");
            }}
          >
            {action === "register" && (
              <label>
                Nama lengkap
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={70}
                />
              </label>
            )}
            {!partner && (
              <label>
                Email
                <span className="with-icon">
                  <Mail />
                  <input
                    type="email"
                    name="email"
                    placeholder="nama@email.com"
                    autoComplete="username"
                    required
                  />
                </span>
              </label>
            )}
            {action === "reset" && (
              <label>
                Kode pemulihan
                <input name="code" required />
              </label>
            )}
            <label>
              {partner
                ? "Kunci mitra"
                : action === "reset"
                  ? "Kata sandi baru"
                  : "Kata sandi"}
              <span className="with-icon password">
                <LockKeyhole />
                <input
                  name={partner ? "key" : "password"}
                  type={show ? "text" : "password"}
                  minLength={8}
                  maxLength={128}
                  placeholder={
                    login ? "Masukkan kata sandi" : "Minimal 8 karakter"
                  }
                  autoComplete={login ? "current-password" : "new-password"}
                  required
                />
                <button
                  className="link"
                  type="button"
                  aria-label={
                    show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                  }
                  onClick={() => toggle(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {login && (
              <div className="bar">
                <label className="row">
                  <input type="checkbox" name="remember" />
                  Ingat saya
                </label>
                <a href="#pulih">Lupa kata sandi?</a>
              </div>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Mohon tunggu…" : login || partner ? "Masuk" : title}{" "}
              {!busy && <ArrowRight />}
            </button>
          </form>
          {login && (
            <>
              <div className="or">atau</div>
              <button
                className="demo"
                disabled={busy}
                onClick={() => act("demo", {}, "jelajah")}
              >
                <Compass /> Coba demo
              </button>
              <p className="center">
                Belum punya akun? <a href="#daftar">Buat akun</a>
              </p>
            </>
          )}
          {login ? (
            <a className="partner-link" href="#mitra">
              Masuk sebagai mitra <ArrowRight />
            </a>
          ) : (
            <a className="partner-link" href="#masuk">
              Kembali ke login
            </a>
          )}
        </section>
      </div>
    </>
  );
}
export function Files({ data, act, busy }) {
  const [err, setErr] = useState("");
  const [removing, confirm] = useState(null);
  async function upload(e, kind) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setErr("");
    if (file.size > 5242880 || !file.name.toLowerCase().endsWith(".pdf"))
      return setErr("Pilih PDF maksimal 5 MB.");
    const reader = new FileReader();
    reader.onload = () =>
      act(
        "upload",
        { kind, name: file.name, data: reader.result.split(",")[1] },
        null,
        "Dokumen tersimpan",
      );
    reader.onerror = () => setErr("Gagal membaca berkas.");
    reader.readAsDataURL(file);
  }
  return (
    <section className="panel stack">
      <h2>Dokumen lamaran</h2>
      <small>
        PDF maksimal 5 MB per berkas. Perubahan disimpan di profil. Gunakan
        dokumen contoh.
      </small>
      {["cv", "portfolio"].map((kind) => {
        const file = data.files.find((f) => f.id === data.user[kind]);
        const title = kind === "cv" ? "CV" : "Portofolio";
        return (
          <div className="file" key={kind}>
            {file && (
              <div className="row">
                <FileText />
                <button
                  type="button"
                  className="link"
                  onClick={() => act("download", { id: file.id })}
                >
                  {file.name} <Download />
                </button>
                <button
                  type="button"
                  aria-label={"Hapus " + title}
                  onClick={() => confirm(kind)}
                >
                  <Trash2 />
                </button>
              </div>
            )}
            {removing === kind && file ? (
              <div className="confirm">
                <p>
                  Hapus {title} dari profil? Lamaran yang sudah dikirim tetap
                  menyimpan salinannya.
                </p>
                <div className="row">
                  <button type="button" onClick={() => confirm(null)}>
                    Batal
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={async () => {
                      await act("remove", { kind });
                      confirm(null);
                    }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ) : (
              <label className="upload">
                <Upload />
                {file ? "Ganti " : "Unggah "}
                {title}
                {kind === "portfolio" ? " (opsional)" : ""}
                <input
                  type="file"
                  accept="application/pdf"
                  disabled={busy}
                  onChange={(e) => upload(e, kind)}
                />
              </label>
            )}
          </div>
        );
      })}
      {err && <p role="alert">{err}</p>}
    </section>
  );
}
export function Profile(props) {
  const { data, act } = props,
    u = data.user;
  return (
    <>
      <h1>Profil &amp; berkas</h1>
      <p>Kelola dokumen lamaran dan preferensi pengingatmu.</p>
      <div className="split reverse">
        <aside className="stack">
          <div className="navy panel stack identity">
            <b className="avatar big">{initials(u.name)}</b>
            <h2>{u.name}</h2>
            <p>{u.major}</p>
            <small>
              {u.demo ? "Akun demo · Buat demo baru setelah keluar." : u.email}
            </small>
          </div>
          <a className="button" href="#jelajah">
            Lihat lowongan <ArrowRight />
          </a>
          <button className="logout" onClick={() => act("logout", {}, "masuk")}>
            <LogOut />
            Keluar
          </button>
        </aside>
        <div className="stack">
          <Files {...props} />
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              act("profile", values(e), null, "Profil diperbarui");
            }}
          >
            <h2>Preferensi &amp; privasi</h2>
            <label>
              Nama lengkap
              <input
                name="name"
                required
                maxLength={70}
                defaultValue={u.name}
              />
            </label>
            <label>
              Program studi
              <input
                name="major"
                required
                maxLength={80}
                defaultValue={u.major}
              />
            </label>
            <label className="row">
              <Bell />
              Pengingat tenggat
              <input
                className="switch"
                name="remind"
                type="checkbox"
                defaultChecked={u.remind}
              />
            </label>
            <small>
              Notifikasi dalam aplikasi pada H−3 dan H−1 untuk lowongan
              tersimpan yang belum dilamar.
            </small>
            <button className="primary">Simpan perubahan</button>
          </form>
        </div>
      </div>
    </>
  );
}
export function Partner({ data, act }) {
  return (
    <>
      <h1>Portal mitra</h1>
      <p>PT Nusantara Digital · Simulasi rekrutmen</p>
      <div className="split partner">
        <div className="panel stack">
          <h2>Lamaran masuk</h2>
          {!data.applications.length && <p>Belum ada lamaran.</p>}
          {data.applications.map((a) => (
            <article key={a.id} className="line stack">
              <h3>{data.jobs.find((j) => j.id === a.job)?.title}</h3>
              <span>
                {a.name} · {a.email}
              </span>
              <div className="row">
                <button onClick={() => act("download", { id: a.cv })}>
                  Unduh CV
                </button>
                {a.portfolio && (
                  <button onClick={() => act("download", { id: a.portfolio })}>
                    Portofolio
                  </button>
                )}
              </div>
              <label>
                Status lamaran
                <select
                  value={a.status}
                  onChange={(e) =>
                    act(
                      "status",
                      { id: a.id, status: e.target.value },
                      null,
                      "Status diperbarui",
                    )
                  }
                >
                  {[
                    "Terkirim",
                    "Sedang diproses",
                    "Wawancara",
                    "Diterima",
                    "Ditolak",
                  ].map((s) => (
                    <option disabled={s === "Terkirim"} key={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </article>
          ))}
          <h2>Lowongan terbit</h2>
          {data.jobs.map((j) => (
            <div key={j.id}>
              {j.title} · {j.deadline}
            </div>
          ))}
        </div>
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await act("publish", values(e), null, "Lowongan terbit"))
              form.reset();
          }}
        >
          <h2>Terbitkan lowongan</h2>
          {Object.entries({
            title: "Posisi",
            field: "Bidang",
            city: "Kota",
            published: "Tanggal publikasi",
            deadline: "Tenggat pendaftaran",
            description: "Tanggung jawab",
            benefits: "Fasilitas & hak",
            contact: "Narahubung",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              {k === "description" ? (
                <textarea required name={k} maxLength={1600} />
              ) : (
                <input
                  name={k}
                  required
                  maxLength={160}
                  type={["published", "deadline"].includes(k) ? "date" : "text"}
                  defaultValue={k === "published" ? data.today : undefined}
                  max={k === "published" ? data.today : undefined}
                  min={k === "deadline" ? data.today : undefined}
                />
              )}
            </label>
          ))}
          <label>
            Sistem kerja
            <select name="mode">
              <option>Hybrid</option>
              <option>Remote</option>
              <option>On-site</option>
            </select>
          </label>
          <button className="primary">Terbitkan</button>
        </form>
      </div>
    </>
  );
}
