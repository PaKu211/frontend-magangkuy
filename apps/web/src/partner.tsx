import { kinds } from "@mk/contracts/documents";
import {
  candidates,
  closes,
  content,
  Denied,
  hasAssignment,
  latest,
  modes,
  type Operation,
  options,
  type Position,
  policy,
  type Submission,
  states,
  type Workspace,
} from "@mk/contracts/partner";
import { stages } from "@mk/contracts/tracker";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FilePenLine,
  MapPin,
  Mountain,
  Plus,
  Search,
  UsersRound,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { date, Modal } from "./panels";
import { actor, blank, commit, readLab } from "./partner-store";
import { ReportForm } from "./report-form";
import "./partner.css";

type Candidate = ReturnType<typeof candidates>[number];
type Panel =
  | { kind: "edit"; item?: Position }
  | { kind: "submit" | "apply"; item: Position }
  | { kind: "move"; person: Candidate; title: string }
  | { kind: "history"; row: Submission };
const pages = ["Lowongan", "Kandidat", "Profil organisasi"] as const;
const uuid = () => crypto.randomUUID();
function load() {
  try {
    return readLab();
  } catch {
    return null;
  }
}
export default function Partner({ student }: { student: boolean }) {
  const [data, set] = useState(load);
  useEffect(() => {
    const refresh = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, []);
  if (!data)
    return (
      <main className="wrap">
        <h1>Simulasi tidak tersedia</h1>
        <p role="alert">Periksa penyimpanan browser atau buka tab baru.</p>
        <a href="/beranda">Kembali ke beranda</a>
      </main>
    );
  return <Portal student={student} w={data} update={set} />;
}
function Portal({
  student,
  w,
  update,
}: {
  student: boolean;
  w: Workspace;
  update: (w: Workspace) => void;
}) {
  const [orgId, select] = useState("karsa");
  const [page, show] = useState<(typeof pages)[number]>("Lowongan");
  const [filter, choose] = useState("");
  const [query, search] = useState("");
  const [panel, open] = useState<Panel | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [notice, say] = useState("");
  const user = actor(student);
  const org = w.orgs.find((o) => o.id === orgId) ?? w.orgs[0];
  if (!org) return null;
  const verified = org.status === "verified";
  const positions = w.positions.filter((p) => p.org === org.id);
  const assigned = student || !verified ? [] : positions.filter((p) => hasAssignment(w, user, p));
  const people = assigned.flatMap((item) =>
    candidates(w, user, item.id).map((person) => ({ person, item })),
  );
  const mine = w.submissions.filter((s) => s.owner === user.id);
  const available = w.positions.filter(
    (p) =>
      p.state === "published" &&
      closes(p) >= Date.now() &&
      w.orgs.some((o) => o.id === p.org && o.status === "verified") &&
      !mine.some((s) => s.listing === p.id),
  );
  function navigate(next: typeof page, f = "") {
    show(next);
    choose(f);
    search("");
    say("");
  }
  function close() {
    if (!busy) {
      open(null);
      fail("");
    }
  }
  async function save(op: Operation) {
    if (busy) return;
    wait(true);
    fail("");
    say("");
    try {
      const next = await commit(student, op);
      update(next);
      open(null);
      if (op.type === "create" || op.type === "edit" || op.type === "submit") navigate("Lowongan");
      say(
        {
          create: "Draf tersimpan.",
          edit: "Perubahan tersimpan sebagai draf.",
          submit: "Lowongan diajukan untuk ditinjau kampus.",
          move: "Tahap diperbarui. Riwayat mahasiswa telah berubah.",
          apply: "Lamaran simulasi tercatat. Lihat nomor dan riwayat di bawah.",
          review: "Tinjauan tersimpan.",
        }[op.type],
      );
    } catch (e) {
      fail(
        e instanceof Denied
          ? e.message
          : "Perubahan belum tersimpan. Periksa penyimpanan tab dan coba lagi.",
      );
    } finally {
      wait(false);
    }
  }
  const matching = (s: string) => s.toLowerCase().includes(query.trim().toLowerCase());
  const jobs = positions.filter(
    (p) => (!filter || p.state === filter) && matching(`${p.title} ${p.city}`),
  );
  const rows = people.filter(
    ({ person, item }) =>
      (!filter || item.id === filter) && matching(`${person.name} ${person.program}`),
  );
  const listing = page === "Lowongan";
  const links = student ? (
    <a href="/mitra">
      Portal mitra <ArrowRight />
    </a>
  ) : (
    <a href="/simulasi-internal">
      Tampilan mahasiswa <ArrowRight />
    </a>
  );
  return (
    <div className="partner">
      <header>
        <div className="wrap ptTop">
          <a href="/beranda" className="brand">
            <Mountain />
            magangkuy
          </a>
          <span className="ptLab">Simulasi</span>
          {student ? (
            <a href="/mitra">
              Portal mitra <ArrowRight />
            </a>
          ) : (
            <label className="ptOrg">
              <Building2 />
              <select
                aria-label="Organisasi aktif"
                value={org.id}
                onChange={(e) => {
                  select(e.target.value);
                  navigate("Lowongan");
                }}
              >
                {w.orgs
                  .filter((o) => user.memberships.includes(o.id))
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
      </header>
      <main className="wrap ptMain">
        <div className="ptBetween">
          <a href="/beranda">
            <ArrowLeft /> Beranda
          </a>
          {!student && links}
          <a href="/kampus">
            Portal kampus <ArrowRight />
          </a>
        </div>
        {student ? (
          <>
            <h1>Lamaran internal</h1>
            <ReportForm w={w} update={update} />
            <p>
              Simulasi mahasiswa · {user.profile?.name}. Tidak ada pengiriman ke perusahaan nyata.
            </p>
            {notice && (
              <div className="ptNotice" role="status">
                {notice}
              </div>
            )}
            {mine.length > 0 && (
              <section className="ptBox">
                <h2>Lamaran saya</h2>
                {mine.map((s) => (
                  <div className="ptRow" key={s.id}>
                    <div className="ptGrow">
                      <strong>{s.title}</strong>
                      <p>
                        {s.company} · No. {s.id}
                      </p>
                      <small>
                        {
                          w.outbox.filter(
                            (n) => n.recipient === user.id && n.key.startsWith(`${s.id}-`),
                          ).length
                        }{" "}
                        pemberitahuan · {stages[latest(s)]}
                      </small>
                    </div>
                    <button type="button" onClick={() => open({ kind: "history", row: s })}>
                      Riwayat <ChevronRight />
                    </button>
                  </div>
                ))}
              </section>
            )}
            <section className="ptBox">
              <h2>Lowongan terbuka</h2>
              {available.map((item) => (
                <div className="ptRow" key={item.id}>
                  <div className="ptGrow">
                    <strong>{item.title}</strong>
                    <p>
                      {w.orgs.find((o) => o.id === item.org)?.name} · {item.mode} · {item.city}
                    </p>
                    <small>Sampai {date(item.deadline)}</small>
                  </div>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => open({ kind: "apply", item })}
                  >
                    Lihat & lamar
                  </button>
                </div>
              ))}
              {!available.length && <p>Belum ada posisi lain yang terbuka.</p>}
            </section>
          </>
        ) : (
          <>
            <div className="ptBetween ptIntro">
              <div>
                <div className="ptOver">Portal mitra</div>
                <h1>
                  {org.name}
                  {verified && <BadgeCheck aria-label="Terverifikasi" />}
                </h1>
              </div>
              {verified && (
                <button className="primary" type="button" onClick={() => open({ kind: "edit" })}>
                  <Plus />
                  Buat lowongan
                </button>
              )}
            </div>
            {!verified && (
              <p className="ptWarning">
                Kemitraan belum aktif. Pembuatan lowongan dan akses kandidat menunggu verifikasi
                kampus.
              </p>
            )}
            <div className="ptMetrics">
              <Metric
                icon={<BriefcaseBusiness />}
                name="Terbit"
                value={positions.filter((p) => p.state === "published").length}
                action={() => navigate("Lowongan", "published")}
              />
              <Metric
                icon={<Clock3 />}
                name="Dalam tinjauan"
                value={positions.filter((p) => p.state === "pending").length}
                action={() => navigate("Lowongan", "pending")}
              />
              <Metric
                icon={<FilePenLine />}
                name="Perlu revisi"
                value={positions.filter((p) => p.state === "returned").length}
                action={() => navigate("Lowongan", "returned")}
              />
              <Metric
                icon={<UsersRound />}
                name="Kandidat"
                value={people.length}
                action={() => navigate("Kandidat")}
              />
            </div>
            <div className="ptTabs">
              {pages.map((p) => (
                <button type="button" key={p} aria-pressed={page === p} onClick={() => navigate(p)}>
                  {p}
                </button>
              ))}
            </div>
            {notice && (
              <div className="ptNotice" role="status">
                {notice}
              </div>
            )}
            {page === "Profil organisasi" ? (
              <section className="ptBox">
                <h2>{org.name}</h2>
                <p>
                  {org.sector} · {org.city}
                </p>
                <p>{org.about}</p>
                <p>
                  {verified ? "Kemitraan terverifikasi" : "Menunggu verifikasi"} · Status ditetapkan
                  oleh kampus.
                </p>
              </section>
            ) : (
              <section className="ptBox">
                {!listing && (
                  <p className="accessHint">
                    Nara Contoh · Hanya kandidat dari posisi yang ditugaskan kepadamu.
                  </p>
                )}
                <div className="ptControls">
                  <h2>{listing ? "Daftar lowongan" : "Kandidat saya"}</h2>
                  <label>
                    <Search />
                    <input
                      type="search"
                      aria-label={listing ? "Cari lowongan" : "Cari kandidat"}
                      placeholder={listing ? "Cari posisi atau kota" : "Cari nama atau prodi"}
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label={listing ? "Status lowongan" : "Posisi kandidat"}
                    value={filter}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">{listing ? "Semua status" : "Semua posisi"}</option>
                    {listing
                      ? Object.entries(states).map(([id, s]) => (
                          <option key={id} value={id}>
                            {s}
                          </option>
                        ))
                      : assigned.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                  </select>
                </div>
                {listing
                  ? jobs.map((item) => {
                      const count = people.filter((r) => r.item.id === item.id).length;
                      return (
                        <article key={item.id} className="ptRow">
                          <span className="ptStamp">
                            <BriefcaseBusiness />
                          </span>
                          <div className="ptGrow">
                            <strong>{item.title}</strong>
                            <p>
                              <span>
                                <MapPin />
                                {item.city} · {item.mode}
                              </span>{" "}
                              <span>
                                <CalendarDays />
                                {date(item.deadline)}
                              </span>
                            </p>
                            {item.state === "published" && !assigned.includes(item) && (
                              <small>Belum ditugaskan kepadamu · Hubungi admin kampus</small>
                            )}
                            {item.reason && <small className="ptReason">{item.reason}</small>}
                          </div>
                          <span className={`ptState ${item.state}`}>{states[item.state]}</span>
                          <div className="ptTools">
                            {assigned.includes(item) && (
                              <button type="button" onClick={() => navigate("Kandidat", item.id)}>
                                <UsersRound />
                                {count} kandidat
                              </button>
                            )}
                            {verified && item.state !== "pending" && item.state !== "closed" && (
                              <button type="button" onClick={() => open({ kind: "edit", item })}>
                                Edit
                              </button>
                            )}
                            {verified && item.state === "draft" && (
                              <button
                                type="button"
                                className="primary"
                                onClick={() => open({ kind: "submit", item })}
                              >
                                Ajukan
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  : rows.map(({ person, item }) => (
                      <article className="ptRow" key={person.id}>
                        <span className="ptStamp">{person.name.slice(0, 1)}</span>
                        <div className="ptGrow">
                          <strong>{person.name}</strong>
                          <p>
                            {item.title} · {person.program}
                          </p>
                        </div>
                        <span className="ptState">{stages[person.stage]}</span>
                        <button
                          type="button"
                          onClick={() => open({ kind: "move", person, title: item.title })}
                        >
                          Detail <ChevronRight />
                        </button>
                      </article>
                    ))}
                {!(listing ? jobs : rows).length && (
                  <div className="ptEmpty">
                    <Search />
                    <p>
                      {filter || query
                        ? "Tidak ada hasil yang cocok."
                        : listing
                          ? "Belum ada lowongan."
                          : "Belum ada kandidat pada posisi yang ditugaskan."}
                    </p>
                    {(filter || query) && (
                      <button type="button" onClick={() => navigate(page)}>
                        Hapus filter
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
        <p className="ptFoot">Data contoh tersimpan di tab ini. Gunakan informasi sintetis saja.</p>
      </main>
      {panel && <Editor {...{ panel, close, save, error, busy, student, w, orgId: org.id }} />}
    </div>
  );
}
function Metric({
  icon,
  name,
  value,
  action,
}: {
  icon: ReactNode;
  name: string;
  value: number;
  action: () => void;
}) {
  return (
    <button type="button" className="ptMetric" onClick={action}>
      <span>{icon}</span>
      <span>
        <b>{value}</b>
        {name}
      </span>
    </button>
  );
}

function Editor({
  panel,
  close,
  save,
  error,
  busy,
  student,
  w,
  orgId,
}: {
  panel: Panel;
  close: () => void;
  save: (op: Operation) => void;
  error: string;
  busy: boolean;
  student: boolean;
  w: Workspace;
  orgId: string;
}) {
  const [key] = useState(uuid);
  const [step, pick] = useState("");
  const [confirmed, agree] = useState(false);
  const [file, select] = useState("");
  const [problem, warn] = useState("");
  const [user] = useState(() => actor(student));
  const item = "item" in panel ? panel.item : undefined;
  const [initial] = useState(() => item ?? blank());
  const org = w.orgs.find((o) => o.id === (item?.org ?? orgId));
  const editing = panel.kind === "edit";
  const moving = panel.kind === "move" || panel.kind === "history";
  const person = panel.kind === "move" ? panel.person : panel.kind === "history" ? panel.row : null;
  const status = person ? ("stage" in person ? person.stage : latest(person)) : "submitted";
  const allowed = options(status, student);
  const next = allowed.find((x) => x === step);
  const title = editing
    ? item
      ? "Edit lowongan"
      : "Buat lowongan"
    : panel.kind === "submit"
      ? "Tinjau pengajuan"
      : panel.kind === "apply"
        ? "Konfirmasi lamaran"
        : student
          ? "Riwayat lamaran"
          : "Detail kandidat";
  const cta = editing
    ? "Simpan draf"
    : panel.kind === "submit"
      ? "Ajukan ke kampus"
      : panel.kind === "apply"
        ? "Kirim simulasi"
        : "Konfirmasi tahap";
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (editing) {
      const body = new FormData(e.currentTarget);
      const result = content.safeParse({
        ...Object.fromEntries(body),
        weeks: Number(body.get("weeks")),
      });
      if (!result.success) {
        warn("Lengkapi semua kolom dengan nilai yang valid.");
        return;
      }
      save(
        item
          ? { type: "edit", id: item.id, version: item.version, data: result.data }
          : { type: "create", org: orgId, data: result.data, key },
      );
    } else if (panel.kind === "submit")
      save({ type: "submit", key, id: panel.item.id, version: panel.item.version });
    else if (panel.kind === "apply" && file && confirmed)
      save({
        type: "apply",
        key,
        listingId: panel.item.id,
        version: panel.item.version,
        consentVersion: policy,
        confirmed: true,
        documentVersionIds: [file],
      });
    else if (person && next && confirmed)
      save({ type: "move", id: person.id, key, version: person.version, toStatus: next });
  }
  return (
    <Modal title={title} close={close}>
      <form className="ptForm" onSubmit={submit}>
        <div className="panelbody">
          {editing ? (
            <>
              {item?.state === "published" && (
                <p className="ptWarning">
                  Menyimpan perubahan menghentikan publikasi sampai kampus menyetujui kembali.
                </p>
              )}
              {item?.reason && <p className="ptWarning">{item.reason}</p>}
              <label>
                Posisi
                <input required name="title" maxLength={140} defaultValue={initial.title} />
              </label>
              <div className="ptPair">
                <label>
                  Kota
                  <input required name="city" maxLength={100} defaultValue={initial.city} />
                </label>
                <label>
                  Sistem kerja
                  <select name="mode" defaultValue={initial.mode}>
                    {modes.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Durasi (minggu)
                  <input
                    name="weeks"
                    type="number"
                    min={1}
                    max={52}
                    required
                    defaultValue={initial.weeks}
                  />
                </label>
                <label>
                  Tenggat (WIB)
                  <input name="deadline" type="date" required defaultValue={initial.deadline} />
                </label>
              </div>
              <label>
                Kompensasi
                <input
                  name="pay"
                  maxLength={100}
                  required
                  defaultValue={initial.pay}
                  placeholder="Misalnya Rp2.000.000/bulan"
                />
              </label>
              <label>
                Deskripsi tugas
                <textarea
                  name="description"
                  maxLength={2500}
                  rows={3}
                  required
                  defaultValue={initial.description}
                />
              </label>
              <label>
                Persyaratan
                <textarea
                  name="requirements"
                  maxLength={2000}
                  rows={3}
                  required
                  defaultValue={initial.requirements}
                />
              </label>
            </>
          ) : item ? (
            <>
              <h3>{item.title}</h3>
              <p>
                {org?.name} · {item.city} · {item.mode}
              </p>
              <p>
                {item.weeks} minggu · {item.pay}
              </p>
              <p>Ditutup {date(item.deadline)}, 23.59 WIB</p>
              <strong>Deskripsi tugas</strong>
              <p>{item.description}</p>
              <strong>Persyaratan</strong>
              <p>{item.requirements}</p>
              {student ? (
                <>
                  <h3>Data yang dibagikan</h3>
                  <p>
                    {user.profile?.name} · {user.profile?.program}
                  </p>
                  <label>
                    Versi CV
                    <select
                      required
                      value={file}
                      onChange={(e) => {
                        select(e.target.value);
                        agree(false);
                      }}
                    >
                      <option value="">Pilih CV siap pakai</option>
                      {user.docs
                        .filter((d) => d.kind === "cv")
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.id === "sample" ? "CV contoh" : "CV dari Dokumen"} · v{d.revision}
                          </option>
                        ))}
                    </select>
                  </label>
                  <p>
                    Kebijakan simulasi {policy} · Nama, program studi dan referensi versi CV hanya
                    untuk seleksi ini. Catatan pribadi tidak dibagikan. Penarikan menghentikan akses
                    kandidat.
                  </p>
                  <label className="ptAgree">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => agree(e.target.checked)}
                    />
                    Saya setuju membagikan data di atas kepada {org?.name} dalam simulasi ini.
                  </label>
                </>
              ) : (
                <p className="ptNotice">
                  Kampus akan meninjau materi ini. Lowongan belum terbit selama peninjauan.
                </p>
              )}
            </>
          ) : (
            person && (
              <>
                <h3>{person.name}</h3>
                <p>
                  {panel.kind === "move"
                    ? panel.title
                    : panel.kind === "history"
                      ? panel.row.title
                      : ""}{" "}
                  · {person.program}
                </p>
                <small>No. {person.id}</small>
                <p>{person.files.map((f) => `${kinds[f.kind]} · v${f.revision}`).join(", ")}</p>
                {panel.kind === "history" && (
                  <ol>
                    {panel.row.history.map((h, i) => (
                      <li key={i.toString() + h.at}>
                        <strong>{stages[h.stage]}</strong>
                        <p>
                          {h.by === "student" ? "Mahasiswa" : "Diperbarui mitra"} · {date(h.at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
                {allowed.length ? (
                  <>
                    <label>
                      Tahap berikutnya
                      <select
                        value={step}
                        onChange={(e) => {
                          pick(e.target.value);
                          agree(false);
                        }}
                      >
                        <option value="">Pilih tahap</option>
                        {allowed.map((x) => (
                          <option key={x} value={x}>
                            {stages[x]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {next && (
                      <label className="ptAgree">
                        <input
                          type="checkbox"
                          checked={confirmed}
                          onChange={(e) => agree(e.target.checked)}
                        />
                        Konfirmasi perubahan dari {stages[status]} menjadi {stages[next]}. Perubahan
                        akan tercatat dalam riwayat mahasiswa.
                      </label>
                    )}
                  </>
                ) : (
                  <p>{status === "offered" ? "Menunggu jawaban mahasiswa." : "Seleksi selesai."}</p>
                )}
              </>
            )
          )}
        </div>
        <div className="actions">
          {(error || problem) && <p role="alert">{error || problem}</p>}
          <button type="button" disabled={busy} onClick={close}>
            Kembali
          </button>
          {(!moving || allowed.length > 0) && (
            <button
              type="submit"
              className="primary"
              disabled={
                busy ||
                (moving && (!next || !confirmed)) ||
                (panel.kind === "apply" && (!file || !confirmed))
              }
            >
              <CheckCircle2 />
              {cta}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
