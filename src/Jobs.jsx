import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Laptop,
  Building2,
  SlidersHorizontal,
  ArrowDownWideNarrow,
  BriefcaseBusiness,
  X,
  Search,
  Bookmark,
  MapPin,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Clock3,
} from "lucide-react";
import Landscape from "./Landscape";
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
function Save({ data, job, act, compact = false }) {
  const saved = data.saved.includes(job.id);
  const label = saved ? "Hapus dari tersimpan" : "Simpan lowongan";
  return (
    <button
      type="button"
      className={"save " + (saved ? "saved" : "")}
      aria-pressed={saved}
      aria-label={
        compact
          ? label + " " + job.title
          : saved
            ? "Tersimpan, hapus dari daftar"
            : "Simpan lowongan"
      }
      title={label}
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
      <Bookmark fill={saved ? "currentColor" : "none"} />
      {!compact && (saved ? "Tersimpan" : "Simpan lowongan")}
    </button>
  );
}
const marks = [
  <path d="M5 26V6h6l10 12V6h6v20h-6L11 14v12Z" />,
  <path fillRule="evenodd" d="M2 27 13 5h6l11 22h-7l-7-15-4 9h5l3 6Z" />,
  <g>
    <rect x="4" y="17" width="6" height="11" rx="2" />
    <rect x="13" y="10" width="6" height="18" rx="2" />
    <rect x="22" y="4" width="6" height="24" rx="2" />
  </g>,
  <path d="M3 16 13 5l4 4-7 7 7 7-4 4Zm13 0L25 6l4 4-6 6 6 6-4 4Z" />,
  <path d="M9 25a7 7 0 010-14 9 9 0 0117 2 6 6 0 01-1 12Z" />,
  <path
    d="M16 2 29 7v7q-1 10-13 16Q3 24 3 14V7Zm0 6v15q7-4 7-12Z"
    fillRule="evenodd"
  />,
];
function Mark({ job }) {
  const i = job.owner === "mitra" ? 0 : (job.id - 1) % marks.length;
  return (
    <span aria-hidden="true" className={"mark mark" + i}>
      <svg viewBox="0 0 32 32" fill="currentColor">
        {job.id > 6 && job.owner !== "mitra" ? (
          <text
            x="16"
            y="24"
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
          >
            {job.company[0]}
          </text>
        ) : (
          marks[i]
        )}
      </svg>
    </span>
  );
}
function Company({ job }) {
  return (
    <div className="row company">
      <Mark job={job} />
      <span>{job.company}</span>
    </div>
  );
}
function Deadline({ job, data }) {
  const days = (Date.parse(job.deadline) - Date.parse(data.today)) / 86400000;
  const label =
    days < 0
      ? "Ditutup"
      : days === 0
        ? "Terakhir hari ini"
        : days === 1
          ? "Terakhir besok"
          : days + " hari lagi";
  return (
    <span
      className={
        "deadline " + (days < 0 ? "closed" : days <= 3 ? "urgent" : "")
      }
    >
      <CalendarDays />
      {fmt(job.deadline)}
      <b>{label}</b>
    </span>
  );
}
function Card({ job, data, page, act }) {
  const applied = submitted(data, job);
  return (
    <article className="panel card">
      <header>
        <Mark job={job} />
        <div>
          <strong>{job.company}</strong>
          <small title={fmt(job.published)}>
            {relative(job.published, data.today)}
          </small>
        </div>
        <Save compact {...{ job, data, act }} />
      </header>
      <h3>
        <a href={"#detail/" + job.id + "/" + page}>{job.title}</a>
      </h3>
      <div className="meta">
        <span>
          <MapPin />
          {job.city}
        </span>
        <span>
          {job.mode === "On-site" ? <Building2 /> : <Laptop />}
          {job.mode}
        </span>
      </div>
      <div className="cardfoot">
        {applied ? (
          <span className="applied">
            <CheckCircle2 />
            Sudah dilamar
          </span>
        ) : (
          <Deadline {...{ job, data }} />
        )}
        <ArrowRight />
      </div>
    </article>
  );
}
export function Explore(props) {
  const { data, page, filter, filterBy } = props;
  const saved = page === "tersimpan";
  const { q, field, mode, order = "new" } = filter;
  const [savedOrder, setOrder] = useState("deadline");
  const sort = saved ? savedOrder : order;
  const filtered = !saved && (q.trim() || mode || field !== "Semua");
  const items = data.jobs
    .filter((j) =>
      saved
        ? data.saved.includes(j.id)
        : (!mode || mode === j.mode) &&
          (field === "Semua" || field === j.field) &&
          q
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .every((term) =>
              [
                j.title,
                j.company,
                j.city,
                j.city === "Tangerang Selatan" ? "Tangsel" : "",
                j.field,
                j.mode,
              ]
                .join(" ")
                .toLowerCase()
                .includes(term),
            ),
    )
    .sort(
      (a, b) =>
        Number(a.deadline < data.today) - Number(b.deadline < data.today) ||
        (sort === "deadline"
          ? a.deadline.localeCompare(b.deadline)
          : b.published.localeCompare(a.published)),
    );
  const reset = () => filterBy({ q: "", field: "Semua", mode: "" });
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
          <section className="hero">
            <Landscape />
            <div className="banner-text">
              <span className="eyebrow">
                <BriefcaseBusiness />
                Portal magang ITTS
              </span>
              <h1>
                Temukan magang
                <br />
                <em>yang cocok untukmu.</em>
              </h1>
            </div>
            <form
              className="search"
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
                placeholder="Posisi, perusahaan, lokasi"
                value={q}
                onChange={(e) => filterBy({ ...filter, q: e.target.value })}
              />
              <button className="primary">
                Cari <ArrowRight />
              </button>
            </form>
          </section>
          <div className="filters">
            <div className="fields">
              {["Semua", ...new Set(data.jobs.map((j) => j.field))].map((f) => (
                <button
                  key={f}
                  aria-pressed={field === f}
                  onClick={() => filterBy({ ...filter, field: f })}
                >
                  {f}
                </button>
              ))}
            </div>
            <label className="select">
              <SlidersHorizontal />
              <select
                aria-label="Sistem kerja"
                value={mode}
                onChange={(e) => filterBy({ ...filter, mode: e.target.value })}
              >
                <option value="">Sistem kerja</option>
                <option>Remote</option>
                <option>Hybrid</option>
                <option>On-site</option>
              </select>
            </label>
          </div>
        </>
      )}
      <div className="bar result">
        <div className="row">
          <h2 id="results" tabIndex={-1}>
            {saved
              ? "Daftar saya"
              : filtered
                ? "Hasil pencarian"
                : "Lowongan magang"}
          </h2>
          <span className="total" aria-live="polite">
            {items.length}
          </span>
          {filtered && (
            <button className="link clear" onClick={reset}>
              <X />
              Reset
            </button>
          )}
        </div>
        <label className={"select sort " + (sort === "new" ? "recent" : "")}>
          <ArrowDownWideNarrow />
          <select
            aria-label="Urutkan lowongan"
            value={sort}
            onChange={(e) =>
              saved
                ? setOrder(e.target.value)
                : filterBy({ ...filter, order: e.target.value })
            }
          >
            <option value="new">Terbaru</option>
            <option value="deadline">Tenggat terdekat</option>
          </select>
        </label>
      </div>
      <small>
        Simulasi kampus · Semua lowongan dan perusahaan merupakan contoh.
      </small>
      <section className="grid">
        {items.map((j) => (
          <Card {...props} key={j.id} job={j} />
        ))}
      </section>
      {!items.length && (
        <div className="panel stack empty">
          {saved ? <Bookmark /> : <Search />}
          <h3>
            {saved
              ? "Belum ada lowongan tersimpan"
              : "Tidak ada lowongan yang cocok"}
          </h3>
          <p>
            {saved
              ? "Tekan ikon penanda pada lowongan yang ingin kamu lihat lagi."
              : "Coba kata kunci lain atau hapus filter yang aktif."}
          </p>
          {saved ? (
            <a className="button primary" href="#jelajah">
              Jelajahi lowongan
            </a>
          ) : (
            <button onClick={reset}>Hapus filter</button>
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
        <Mark job={j} />
        <div>
          <small>{j.company}</small>
          <h1>{j.title}</h1>
          <span className="row">
            <MapPin />
            {j.mode} · {j.city}
          </span>
        </div>
        <span className="tag">{j.field}</span>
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
        <aside className="stack summary">
          <div className="panel stack">
            <h2>Ringkasan lowongan</h2>
            <div>
              Terbit {relative(j.published, data.today).toLowerCase()}
              <h3>{fmt(j.published)}</h3>
            </div>
            <div className="tint">
              Batas pendaftaran<h3>{fmt(j.deadline)}</h3>
            </div>
            <div className="job-actions">
              <Apply {...props} />
              <Save {...props} />
            </div>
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
      <p>Periksa posisi dan berkas yang akan kamu kirim.</p>
      <form
        className="split review"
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
        <section className="panel stack position">
          <Company job={job} />
          <h2>{job.title}</h2>
          <span>
            {job.mode} · {job.city}
          </span>
          <div className="line">
            <Deadline job={job} data={data} />
          </div>
        </section>
        <div className="stack paperwork">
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
          <h2>Ringkasan pengiriman</h2>
          <div className="sender">
            <span>Pelamar</span>
            <strong>{data.user.name}</strong>
          </div>
          <div className="sender">
            <span>Lampiran</span>
            <strong>
              {[data.user.cv, data.user.portfolio].filter(Boolean).length}{" "}
              dokumen
            </strong>
          </div>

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
                  ? consent
                    ? "Lamaran akan muncul di riwayat."
                    : "Centang persetujuan untuk mengirim lamaran."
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
          <div className="stack empty">
            <BriefcaseBusiness />
            <h3>Belum ada lamaran</h3>
            <p>Setelah kamu mengirim lamaran, statusnya akan muncul di sini.</p>
            <a className="button primary" href="#jelajah">
              Cari lowongan
            </a>
          </div>
        )}
        {list.slice(0, all ? list.length : 2).map((a) => {
          const j = data.jobs.find((j) => j.id === a.job);
          return (
            <article key={a.id}>
              <a className="row" href={"#detail/" + j.id + "/lamaran"}>
                <Mark job={j} />
                <div>
                  <h3>{j.title}</h3>
                  <small>{j.company}</small>
                </div>
              </a>
              <span className="tag" data-status={a.status}>
                {a.status}
              </span>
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
