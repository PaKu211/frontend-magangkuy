import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  Heart,
  MapPin,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Clock3,
} from "lucide-react";
import { Files } from "./Account";
import { Back } from "./App";
const fmt = (d, time = false) =>
  new Date(d).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
    ...(time
      ? { hour: "2-digit", minute: "2-digit", timeZoneName: "short" }
      : {}),
  });
function relative(date, today) {
  const n = (Date.parse(today) - Date.parse(date)) / 86400000;
  return n ? n + " hari lalu" : "Hari ini";
}
const submitted = (data, j) => data.applications.some((a) => a.job === j.id);
function Save({ data, job, act }) {
  const saved = data.saved.includes(job.id);
  return (
    <button
      className={saved ? "saved" : ""}
      aria-pressed={saved}
      disabled={!saved && job.deadline < data.today}
      onClick={() =>
        act(
          "save",
          { job: job.id, value: !saved },
          null,
          saved ? "Dihapus dari Tersimpan" : "Lowongan disimpan",
        )
      }
    >
      <Heart size={16} fill={saved ? "currentColor" : "none"} />
      {saved ? "Tersimpan" : "Simpan"}
    </button>
  );
}
function Company({ job }) {
  return (
    <div className="row">
      <b className="avatar">{job.company[0]}</b>
      <span>{job.company}</span>
    </div>
  );
}
function Card({ job, data, page, act }) {
  const closed = job.deadline < data.today;
  return (
    <article className="panel card">
      <Company job={job} />
      <h3>
        <a href={"#detail/" + job.id + "/" + page}>{job.title}</a>
      </h3>
      <p>
        {job.mode} · {job.city}
      </p>
      <small title={fmt(job.published)}>
        Terbit {relative(job.published, data.today).toLowerCase()}
        {submitted(data, job) && " · Sudah dilamar"}
      </small>
      <div className="bar">
        <span className={"tag " + (closed ? "closed" : "")}>
          {closed ? "Ditutup" : "Tenggat " + fmt(job.deadline)}
        </span>
        <Save {...{ job, data, act }} />
      </div>
    </article>
  );
}
export function Explore(props) {
  const { data, page, filter, filterBy } = props;
  const saved = page === "tersimpan";
  const { q, field, mode } = filter;
  const items = data.jobs.filter((j) =>
    saved
      ? data.saved.includes(j.id)
      : (!mode || mode === j.mode) &&
        (field === "Semua" || field === j.field) &&
        [j.title, j.company, j.city, j.field, j.mode]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      {saved ? (
        <>
          <h1>Lowongan tersimpan</h1>
          <p>
            {data.user.remind
              ? "Pengingat aktif pada H−3 dan H−1."
              : "Pengingat nonaktif."}{" "}
            <a href="#profil">Atur di profil</a>
          </p>
        </>
      ) : (
        <>
          <section className="navy hero">
            <div>
              <span className="eyebrow">Portal magang mahasiswa ITTS</span>
              <h1>
                Mulai kariermu dari
                <br /> peluang yang tepat.
              </h1>
              <p>
                Lowongan terpusat, informasi jelas, dan lamaran lebih mudah
                dipantau.
              </p>
            </div>
            <div className="orbit">
              <ArrowUpRight />
            </div>
          </section>
          <form
            className="panel search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("results").focus();
            }}
          >
            <Search />
            <input
              aria-label="Cari lowongan"
              type="search"
              placeholder="Cari posisi, perusahaan, atau lokasi"
              value={q}
              onChange={(e) => filterBy({ ...filter, q: e.target.value })}
            />
            <button className="primary">
              Cari <ArrowRight />
            </button>
          </form>
          <div className="filters">
            {["Semua", ...new Set(data.jobs.map((j) => j.field))].map((f) => (
              <button
                key={f}
                aria-pressed={field === f}
                onClick={() => filterBy({ ...filter, field: f })}
              >
                {f}
              </button>
            ))}
            <select
              aria-label="Sistem kerja"
              value={mode}
              onChange={(e) => filterBy({ ...filter, mode: e.target.value })}
            >
              <option value="">Semua sistem kerja</option>
              <option>Remote</option>
              <option>Hybrid</option>
              <option>On-site</option>
            </select>
          </div>
        </>
      )}
      <div className="bar result">
        <h2 id="results" tabIndex={-1}>
          {saved
            ? "Daftar saya"
            : q || mode || field !== "Semua"
              ? "Hasil pencarian"
              : "Lowongan pilihan"}
        </h2>
        <small aria-live="polite">{items.length} lowongan</small>
      </div>
      <small>
        Simulasi kampus · Data lowongan dan perusahaan hanya contoh.
      </small>
      <section className="grid">
        {items.map((j) => (
          <Card {...props} key={j.id} job={j} />
        ))}
      </section>
      {!items.length && (
        <div className="panel stack">
          <h3>
            {saved
              ? "Belum ada lowongan tersimpan"
              : "Tidak ada lowongan yang cocok"}
          </h3>
          {saved ? (
            <a href="#jelajah">Jelajahi lowongan</a>
          ) : (
            <button
              onClick={() => filterBy({ q: "", field: "Semua", mode: "" })}
            >
              Hapus filter
            </button>
          )}
        </div>
      )}
    </>
  );
}
function Apply({ data, job, source }) {
  return submitted(data, job) ? (
    <a className="button primary" href="#lamaran">
      Lihat lamaran
    </a>
  ) : job.deadline < data.today ? (
    <button disabled>Ditutup</button>
  ) : (
    <a
      className="button primary"
      href={"#tinjau/" + job.id + "/" + (source || "jelajah")}
    >
      Lamar sekarang <ArrowRight />
    </a>
  );
}
export function Detail(props) {
  const { data, job: j, source } = props;
  return (
    <>
      <Back href={source || "jelajah"} label="Kembali ke lowongan" />
      <section className="navy detail row">
        <b className="avatar big">{j.company[0]}</b>
        <div>
          <small>{j.company}</small>
          <h1>{j.title}</h1>
          <span className="row">
            <MapPin />
            {j.mode} · {j.city}
          </span>
        </div>
        <span className="tag">Contoh mitra kampus</span>
      </section>
      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <h2>Tanggung jawab</h2>
            {j.description
              .split(/\.\s+|\n/)
              .filter(Boolean)
              .map((t, i) => (
                <div className="row" key={i}>
                  <b className="number">{i + 1}</b>
                  {t}
                </div>
              ))}
          </section>
          <div className="pair">
            {[
              ["Fasilitas & hak", ShieldCheck, j.benefits],
              ["Narahubung", Mail, j.contact],
            ].map(([label, Icon, text]) => (
              <section key={label} className="panel stack">
                <h2>{label}</h2>
                <div className="row">
                  <Icon />
                  {text}
                </div>
              </section>
            ))}
          </div>
        </div>
        <aside className="stack">
          <div className="panel stack">
            <h2>Ringkasan lowongan</h2>
            <div>
              Terbit {relative(j.published, data.today).toLowerCase()}
              <h3>{fmt(j.published)}</h3>
            </div>
            <div className="tint">
              Batas pendaftaran<h3>{fmt(j.deadline)}</h3>
            </div>
            <Apply {...props} />
            <Save {...props} />
          </div>
          <small className="warn">
            Simulasi rekrutmen. Hanya gunakan dokumen contoh.
          </small>
        </aside>
      </div>
    </>
  );
}
export function Review(props) {
  const { data, job, act, source, busy } = props;
  const [approved, set] = useState(null);
  const documents = [job.id, data.user.cv, data.user.portfolio].join("/");
  const consent = approved === documents;
  return (
    <>
      <Back
        href={"detail/" + job.id + "/" + (source || "jelajah")}
        label="Kembali ke detail lowongan"
      />
      <h1>Tinjau lamaran</h1>
      <p>Pastikan informasi berikut sesuai sebelum mengirim.</p>
      <form
        className="split"
        onSubmit={(e) => {
          e.preventDefault();
          act(
            "apply",
            {
              job: job.id,
              consent,
              cv: data.user.cv,
              portfolio: data.user.portfolio,
            },
            "berhasil/" + job.id,
          );
        }}
      >
        <div className="stack">
          <Files {...props} />
          <div className="panel stack">
            <h2>Persetujuan berbagi dokumen</h2>
            <label className="row">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => set(e.target.checked ? documents : null)}
              />
              Saya setuju nama, email, dan dokumen dibagikan kepada{" "}
              {job.company} untuk simulasi rekrutmen.
            </label>
          </div>
        </div>
        <aside className="panel stack">
          <Company job={job} />
          <h2>{job.title}</h2>
          <span>
            {job.mode} · {job.city}
          </span>
          <span className="line">Batas pendaftaran · {fmt(job.deadline)}</span>
          {submitted(data, job) || job.deadline < data.today ? (
            <Apply {...props} />
          ) : (
            <>
              <button
                className="primary"
                disabled={busy || !data.user.cv || !consent}
              >
                Kirim lamaran <ArrowRight />
              </button>
              <small>
                {data.user.cv
                  ? "Lamaran akan dicatat di Riwayat lamaran."
                  : "Unggah CV untuk melanjutkan."}
              </small>
            </>
          )}
        </aside>
      </form>
    </>
  );
}
export function Success({ data, job }) {
  if (!submitted(data, job))
    return <Back href="jelajah" label="Kembali ke Jelajah" />;
  return (
    <section className="panel stack success">
      <CheckCircle2 size={60} />
      <h1>Lamaran terkirim!</h1>
      <p>
        Lamaran simulasi untuk {job.title} di {job.company} sudah tercatat.
      </p>
      <a className="button primary" href="#lamaran">
        Lihat riwayat lamaran
      </a>
      <a href="#jelajah">Jelajahi lowongan lain</a>
    </section>
  );
}
export function History({ data }) {
  const [all, show] = useState(false);
  const list = data.applications;
  return (
    <>
      <h1>Riwayat lamaran</h1>
      <p>Pantau status dan tanggal lamaran dengan lebih mudah.</p>
      <div className="stats">
        <div className="tint">
          <b>{list.length}</b>Total lamaran
        </div>
        <div className="tint blue">
          <b>{list.filter((a) => a.status === "Wawancara").length}</b>Wawancara
        </div>
        <div className="panel bar">
          <strong>Alur status</strong>
          <span className="tag">Terkirim</span>→
          <span className="tag">Diproses</span>→
          <span className="tag blue">Wawancara</span>
        </div>
      </div>
      <div className="bar result">
        <h2>{all ? "Semua lamaran" : "Lamaran terbaru"}</h2>
        {list.length > 2 && (
          <button onClick={() => show(!all)}>
            {all ? "Tampilkan ringkasan" : "Lihat semua lamaran"}
          </button>
        )}
      </div>
      <section className="panel history">
        {!list.length && (
          <div className="stack">
            <p>Belum ada lamaran yang dikirim.</p>
            <a href="#jelajah">Cari lowongan</a>
          </div>
        )}
        {list.slice(0, all ? list.length : 2).map((a) => {
          const j = data.jobs.find((j) => j.id === a.job);
          return (
            <article key={a.id}>
              <a className="row" href={"#detail/" + j.id + "/lamaran"}>
                <b className="avatar">{j.company[0]}</b>
                <div>
                  <h3>{j.title}</h3>
                  <small>{j.company}</small>
                </div>
              </a>
              <span className="tag">{a.status}</span>
              <small>{fmt(a.created, true)}</small>
            </article>
          );
        })}
      </section>
      <p className="row">
        <Clock3 />
        Pembaruan dari mitra diperiksa setiap 30 detik.
      </p>
    </>
  );
}
