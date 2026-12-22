import { type ProfileResponse, profileResponse } from "@mk/contracts";
import { type Version, validateMeta } from "@mk/contracts/documents";
import { policy, type RecruitmentBoard, recruitmentBoard, states } from "@mk/contracts/partner";
import { type Stage, stages, transitions, wib } from "@mk/contracts/tracker";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { useEffect, useState } from "react";
import { date, Modal } from "./panels";
import { AccountError, type Api } from "./secure-api";
import "./portal.css";

type Job = RecruitmentBoard["jobs"][number];
type Application = { id: string; version: number; title: string; company: string; status: Stage };
type Candidate = {
  id: string;
  version: number;
  name: string;
  program: string | null;
  stage: Stage;
  files: Version[];
};
type State = {
  me: ProfileResponse;
  board: RecruitmentBoard;
  documents: Version[] | null;
  applications: Application[];
  assigned: { id: string; title: string }[];
  saved: string[];
};
const modes = { hybrid: "Hybrid", onsite: "Di kantor", remote: "Jarak jauh" };
type Dialog =
  | { kind: "post"; job?: Job }
  | { kind: "apply" | "review"; job: Job }
  | { kind: "stage"; id: string; label: string; stage: Stage; version: number }
  | { kind: "profile" };
type Panel = "Lowongan" | "Lamaran" | "CV saya" | "Kandidat";
const isoDay = (job: Job) => wib(new Date(Date.parse(job.closesAt) - 1).toISOString());
function issue(e: unknown) {
  return e instanceof AccountError
    ? e.message
    : "Permintaan belum terkonfirmasi. Periksa koneksi lalu muat ulang.";
}
async function load(api: Api): Promise<State> {
  const me = profileResponse.parse(await api.read("me"));
  const has = (role: string) => me.data.memberships.some((m) => m.role === role);
  const [board, documents, applications, assigned, saved] = await Promise.all([
    api.read("recruitment").then((value) => recruitmentBoard.parse(value)),
    has("student") ? api.pages<Version>("documents").catch(() => null) : [],
    has("student") ? api.pages<Application>("applications?kind=internal") : [],
    has("recruiter") ? api.pages<{ id: string; title: string }>("partner/assigned") : [],
    has("student") ? api.pages<{ id: string }>("me/bookmarks") : [],
  ]);
  return { me, board, documents, applications, assigned, saved: saved.map((row) => row.id) };
}
export default function Portal({ api }: { api: Api }) {
  const [state, set] = useState<State>();
  const [panel, tab] = useState<Panel>("Lowongan");
  const [query, search] = useState("");
  const [savedOnly, filter] = useState(false);
  const [dialog, open] = useState<Dialog>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [notice, tell] = useState("");
  const [revision, refresh] = useState(0);
  const [people, candidates] = useState<{ title: string; items: Candidate[] }>();
  const [events, history] = useState<{
    id: string;
    items: { seq: number; toStatus: Stage; occurredAt: string }[];
  }>();
  const [key, newKey] = useState(() => crypto.randomUUID());
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload after a committed write
  useEffect(() => {
    let active = true;
    set(undefined);
    candidates(undefined);
    history(undefined);
    load(api)
      .then((data) => {
        if (active) set(data);
      })
      .catch((e) => {
        if (active) fail(issue(e));
      });
    return () => {
      active = false;
    };
  }, [api, revision]);
  function show(d?: Dialog) {
    open(d);
    fail("");
    tell("");
    newKey(crypto.randomUUID());
  }
  function reload() {
    fail("");
    refresh((n) => n + 1);
  }
  async function run(task: () => Promise<string>, update = true) {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      const msg = await task();
      tell(msg);
      open(undefined);
      if (update) reload();
    } catch (e) {
      fail(issue(e));
    } finally {
      wait(false);
    }
  }
  const alert = error && <p role="alert">{error}</p>;
  if (!state)
    return (
      <main className="wrap portal">
        {error ? (
          <>
            {alert}
            <button type="button" onClick={reload}>
              Coba lagi
            </button>
          </>
        ) : (
          <p role="status">Memuat ruang kerja…</p>
        )}
      </main>
    );
  const { me, board, documents, applications, assigned, saved } = state;
  const profile = me.data;
  const student = profile.memberships.some((m) => m.role === "student");
  const recruiter = profile.memberships.some((m) => m.role === "recruiter");
  const admins = profile.memberships.filter((m) => m.role === "campus_admin");
  const cvs = documents?.filter((v) => v.kind === "cv") ?? [];
  const ready = cvs.filter((v) => v.state === "ready");
  const panels: Panel[] = ["Lowongan"];
  if (student) panels.push("Lamaran", "CV saya");
  if (recruiter) panels.push("Kandidat");
  const jobs = board.jobs.filter(
    (j) =>
      (!savedOnly || saved.includes(j.id)) &&
      [j.title, j.company, j.city, j.campus, j.requirements]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function submit(d: Dialog, fields: FormData) {
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    void run(async () => {
      switch (d.kind) {
        case "profile":
          await api.write(
            "me",
            { displayName: value("displayName"), timezone: value("timezone") },
            me.version,
            "PATCH",
          );
          return "Profil diperbarui.";
        case "post": {
          const pair = board.partners[Number(value("pair"))];
          if (!d.job && !pair) throw new AccountError("Pilih mitra kampus.");
          await api.write(
            "recruitment",
            {
              action: "send",
              ...(d.job
                ? { id: d.job.id, version: d.job.version }
                : { companyId: pair?.companyId, campusId: pair?.campusId }),
              title: value("title"),
              description: value("description"),
              requirements: value("requirements"),
              city: value("city"),
              deadline: value("deadline"),
              weeks: Number(value("weeks")),
              mode: value("mode"),
            },
            undefined,
            "POST",
            key,
          );
          return "Lowongan dikirim untuk ditinjau kampus.";
        }
        case "review":
          await api.write(
            "recruitment",
            {
              action: "review",
              id: d.job.id,
              version: d.job.version,
              decision: value("decision"),
              reason: value("reason"),
            },
            undefined,
            "POST",
            key,
          );
          return "Keputusan kampus tersimpan.";
        case "apply": {
          const receipt = await api.write<{ id: string }>(
            "applications/internal",
            {
              listingId: d.job.id,
              documentVersionIds: [value("cv")],
              confirmed: fields.has("consent"),
              consentVersion: policy,
            },
            d.job.version,
            "POST",
            key,
          );
          tab("Lamaran");
          return `Lamaran terkirim. Nomor pengajuan ${receipt.id}`;
        }
        case "stage":
          await api.write(
            `applications/${d.id}/events`,
            { toStatus: d.stage },
            d.version,
            "POST",
            key,
          );
          return `Status diperbarui menjadi ${stages[d.stage]}.`;
      }
    });
  }
  function steps(id: string, label: string, stage: Stage, version: number, owner: boolean) {
    return transitions[stage]
      .filter((s) => ["accepted", "declined", "withdrawn"].includes(s) === owner)
      .map((s) => (
        <button
          key={s}
          disabled={busy}
          type="button"
          onClick={() => show({ kind: "stage", id, label, stage: s, version })}
        >
          {s === "withdrawn"
            ? "Tarik lamaran"
            : s === "accepted"
              ? "Terima tawaran"
              : s === "declined"
                ? "Tolak tawaran"
                : stages[s]}
        </button>
      ));
  }
  return (
    <main className="wrap portal">
      <section className="portalHero">
        <div>
          <small>RUANG KERJA</small>
          <h1>{profile.displayName}</h1>
          <p>
            {student
              ? `${applications.length} lamaran · ${saved.length} tersimpan`
              : recruiter
                ? `${assigned.length} posisi ditugaskan`
                : "Kelola profil dan akses organisasimu."}
          </p>
        </div>
        <div className="portalActions">
          <button type="button" onClick={() => show({ kind: "profile" })}>
            Edit profil
          </button>
          <button type="button" disabled={busy} onClick={reload}>
            <RefreshCw />
            Perbarui
          </button>
        </div>
      </section>
      <div className="portalActions">
        {panels.map((p) => (
          <button
            type="button"
            aria-pressed={panel === p}
            key={p}
            disabled={busy}
            onClick={() => {
              tab(p);
              candidates(undefined);
              fail("");
              tell("");
            }}
          >
            {p}
          </button>
        ))}
        {admins.map((a) => (
          <a key={a.orgId} href={`/akun/kampus/${a.orgId}`}>
            Penugasan perekrut <ArrowRight />
          </a>
        ))}
        {board.partners.length > 0 && (
          <button type="button" className="primary" onClick={() => show({ kind: "post" })}>
            <Plus />
            Buat lowongan
          </button>
        )}
      </div>
      <p role="status">{busy ? "Memproses…" : notice}</p>
      {!dialog && alert}
      {!profile.memberships.length && (
        <section className="portalCard">
          <h2>Hubungkan akun ke organisasi</h2>
          <p>
            Lengkapi nama di profil. Berikan ID akun ini kepada pengelola kampus atau perusahaan
            untuk verifikasi keanggotaan.
          </p>
          <code>{profile.id}</code>
        </section>
      )}
      {panel === "Lowongan" && (
        <>
          <div className="portalSearch">
            <Search />
            <input
              type="search"
              aria-label="Cari lowongan"
              placeholder="Cari posisi, kota, keahlian"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {student && (
              <button type="button" aria-pressed={savedOnly} onClick={() => filter(!savedOnly)}>
                <Bookmark />
                Tersimpan
              </button>
            )}
          </div>
          <h2>{jobs.length} lowongan</h2>
          {!jobs.length && (
            <p>
              {query || savedOnly
                ? "Tidak ada hasil yang cocok."
                : "Belum ada lowongan untuk keanggotaanmu."}
            </p>
          )}
          <div className="portalGrid">
            {jobs.map((j) => (
              <section key={j.id} className="portalCard">
                <small>
                  {j.company} · {j.campus}
                </small>
                <h3>{j.title}</h3>
                <p>
                  <MapPin />
                  {j.city} · {modes[j.mode]} {j.weeks && `· ${j.weeks} minggu`}
                </p>
                <p>
                  <CalendarDays />
                  {states[j.state]} · Tenggat{" "}
                  {date(new Date(Date.parse(j.closesAt) - 1).toISOString())} WIB
                </p>
                <details>
                  <summary>Deskripsi dan persyaratan</summary>
                  <p>{j.description}</p>
                  <h4>Persyaratan</h4>
                  <p>{j.requirements}</p>
                </details>
                {j.reason && <p>Catatan kampus · {j.reason}</p>}
                <div className="portalActions">
                  {j.canEdit && (
                    <button type="button" onClick={() => show({ kind: "post", job: j })}>
                      Revisi
                    </button>
                  )}
                  {j.canReview && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => show({ kind: "review", job: j })}
                    >
                      Tinjau lowongan
                    </button>
                  )}
                  {j.canApply && (
                    <>
                      <button
                        type="button"
                        className="primary"
                        disabled={busy}
                        onClick={() =>
                          ready.length ? show({ kind: "apply", job: j }) : tab("CV saya")
                        }
                      >
                        {ready.length ? "Lamar" : "Siapkan CV"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={saved.includes(j.id)}
                        onClick={() =>
                          run(async () => {
                            await api.read(`me/bookmarks/${j.id}`, {
                              method: saved.includes(j.id) ? "DELETE" : "PUT",
                            });
                            return saved.includes(j.id)
                              ? "Dihapus dari daftar tersimpan."
                              : "Lowongan tersimpan.";
                          })
                        }
                      >
                        <Bookmark />
                        {saved.includes(j.id) ? "Batal simpan" : "Simpan"}
                      </button>
                    </>
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
      {panel === "CV saya" && (
        <section className="portalCard">
          <h2>Dokumen pribadi</h2>
          {documents === null ? (
            <p role="alert">Penyimpanan atau pemindai belum tersedia. CV belum dapat diunggah.</p>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const file = new FormData(e.currentTarget).get("cv");
                  if (!(file instanceof File)) return;
                  void run(async () => {
                    try {
                      validateMeta(file.size, file.type);
                    } catch (e) {
                      throw new AccountError((e as Error).message);
                    }
                    const latest = cvs[0] as (Version & { documentId: string }) | undefined;
                    const upload = await api.write<{ version: Version }>(
                      latest ? `documents/${latest.documentId}/versions` : "documents/uploads",
                      { kind: "cv", mediaType: file.type, bytes: file.size },
                    );
                    const id = upload.version.id;
                    await api.read(`document-uploads/${id}`, {
                      method: "PUT",
                      body: file,
                      headers: { "Content-Type": "application/pdf" },
                    });
                    const result = await api.read<Version>(`document-versions/${id}/confirm`, {
                      method: "POST",
                    });
                    return result.state === "ready"
                      ? "CV siap dilampirkan."
                      : "CV tidak lolos pemeriksaan dan tidak dapat dilampirkan.";
                  });
                }}
              >
                <label>
                  Unggah CV pribadi · PDF hingga 5 MiB
                  <input type="file" name="cv" required accept="application/pdf" />
                </label>
                <button className="primary" type="submit" disabled={busy}>
                  Unggah dan periksa CV
                </button>
              </form>
              {cvs.map((v) => (
                <div key={v.id} className="portalActions">
                  <p>
                    CV versi {v.revision} · {date(v.created)} ·{" "}
                    {v.state === "ready"
                      ? "Siap"
                      : v.state === "quarantine"
                        ? "Menunggu pemeriksaan"
                        : "Diblokir"}
                  </p>
                  {v.state === "quarantine" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api.read(`document-versions/${v.id}/confirm`, { method: "POST" });
                          return "Pemeriksaan selesai.";
                        })
                      }
                    >
                      Periksa lagi
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Hapus versi CV ini?"))
                        void run(async () => {
                          await api.read(`document-versions/${v.id}`, { method: "DELETE" });
                          return "Versi dihapus.";
                        });
                    }}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      )}
      {panel === "Lamaran" && (
        <>
          <h2>Lamaran saya</h2>
          {!applications.length && <p>Belum ada lamaran terkirim.</p>}
          {applications.map((a) => (
            <section key={a.id} className="portalCard">
              <small>{a.company}</small>
              <h3>
                {a.title} · {stages[a.status]}
              </h3>
              <p>Nomor pengajuan {a.id}</p>
              <div className="portalActions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      history({ id: a.id, items: await api.pages(`applications/${a.id}/events`) });
                      return "";
                    }, false)
                  }
                >
                  Riwayat seleksi
                </button>
                {steps(a.id, a.title, a.status, a.version, true)}
              </div>
              {events?.id === a.id && (
                <ol>
                  {events.items.map((e) => (
                    <li key={e.seq}>
                      {stages[e.toStatus]} · {date(e.occurredAt)} WIB
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </>
      )}
      {panel === "Kandidat" && (
        <>
          <h2>Posisi yang ditugaskan</h2>
          {!assigned.length && <p>Belum ada penugasan dari kampus.</p>}
          {assigned.map((j) => (
            <button
              key={j.id}
              type="button"
              disabled={busy}
              onClick={() => {
                candidates(undefined);
                void run(async () => {
                  candidates({
                    title: j.title,
                    items: await api.pages(`partner/listings/${j.id}/candidates`),
                  });
                  return "";
                }, false);
              }}
            >
              <BriefcaseBusiness />
              {j.title}
            </button>
          ))}
          {people && (
            <h2>
              {people.title} · {people.items.length} kandidat
            </h2>
          )}
          {people?.items.map((a) => (
            <section className="portalCard" key={a.id}>
              <h3>
                {a.name} · {stages[a.stage]}
              </h3>
              <p>{a.program}</p>
              <div className="portalActions">
                {a.files
                  .filter((f) => f.kind === "cv" && transitions[a.stage].length)
                  .map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api.pdf(`candidate-cvs/${a.id}/${f.id}`);
                          return "CV diunduh.";
                        }, false)
                      }
                    >
                      Unduh CV versi {f.revision}
                    </button>
                  ))}
                {steps(a.id, a.name, a.stage, a.version, false)}
              </div>
            </section>
          ))}
        </>
      )}
      {dialog && (
        <Modal
          title={
            dialog.kind === "profile"
              ? "Edit profil"
              : dialog.kind === "post"
                ? "Pengajuan lowongan"
                : dialog.kind === "apply"
                  ? "Konfirmasi lamaran"
                  : dialog.kind === "review"
                    ? "Keputusan kampus"
                    : "Konfirmasi tahap"
          }
          close={() => {
            if (!busy) show();
          }}
        >
          <form
            className="panelbody"
            onSubmit={(e) => {
              e.preventDefault();
              submit(dialog, new FormData(e.currentTarget));
            }}
          >
            {dialog.kind === "profile" && (
              <>
                <label>
                  Nama lengkap
                  <input
                    name="displayName"
                    defaultValue={profile.displayName}
                    maxLength={160}
                    required
                  />
                </label>
                <label>
                  Zona waktu
                  <select name="timezone" defaultValue={profile.timezone}>
                    {[
                      ...new Set([
                        profile.timezone,
                        "Asia/Jakarta",
                        "Asia/Makassar",
                        "Asia/Jayapura",
                      ]),
                    ].map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {dialog.kind === "post" && (
              <>
                {!dialog.job && (
                  <label>
                    Perusahaan dan kampus
                    <select name="pair">
                      {board.partners.map((p, i) => (
                        <option key={p.companyId + p.campusId} value={i}>
                          {p.company} · {p.campus}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Posisi
                  <input name="title" defaultValue={dialog.job?.title} maxLength={140} required />
                </label>
                <label>
                  Kota
                  <input
                    name="city"
                    defaultValue={dialog.job?.city ?? ""}
                    required
                    maxLength={100}
                  />
                </label>
                <label>
                  Sistem kerja
                  <select name="mode" defaultValue={dialog.job?.mode}>
                    {Object.entries(modes).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Durasi dalam minggu
                  <input
                    type="number"
                    name="weeks"
                    min="1"
                    max="52"
                    defaultValue={dialog.job?.weeks ?? 12}
                    required
                  />
                </label>
                <label>
                  Batas pendaftaran (WIB)
                  <input
                    name="deadline"
                    type="date"
                    min={wib(new Date().toISOString())}
                    defaultValue={dialog.job ? isoDay(dialog.job) : ""}
                    required
                  />
                </label>
                <label>
                  Deskripsi
                  <textarea
                    required
                    name="description"
                    maxLength={2500}
                    defaultValue={dialog.job?.description}
                  />
                </label>
                <label>
                  Persyaratan
                  <textarea
                    required
                    name="requirements"
                    maxLength={2000}
                    defaultValue={dialog.job?.requirements}
                  />
                </label>
              </>
            )}
            {dialog.kind === "review" && (
              <>
                <h3>
                  {dialog.job.title} · {dialog.job.company}
                </h3>
                <p>{dialog.job.description}</p>
                <p>{dialog.job.requirements}</p>
                <label>
                  Keputusan
                  <select required name="decision" defaultValue="">
                    <option disabled value="">
                      Pilih keputusan
                    </option>
                    <option value="returned">Kembalikan untuk revisi</option>
                    <option value="published">Terbitkan</option>
                  </select>
                </label>
                <label>
                  Alasan
                  <textarea name="reason" required maxLength={600} />
                </label>
                <p>Perlu verifikasi dua langkah dalam 15 menit terakhir.</p>
              </>
            )}
            {dialog.kind === "apply" && (
              <>
                <h3>
                  {dialog.job.title} · {dialog.job.company}
                </h3>
                <label>
                  CV yang dibagikan
                  <select name="cv" required>
                    {ready.map((v) => (
                      <option key={v.id} value={v.id}>
                        CV versi {v.revision} · {date(v.created)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input type="checkbox" name="consent" required /> Saya menyetujui pembagian nama{" "}
                  {profile.displayName}, program studi jika tersedia, dan CV terpilih kepada
                  perekrut yang ditugaskan di {dialog.job.company}. CV dapat diunduh selama seleksi
                  aktif. Salinan yang sudah diunduh tidak dapat ditarik kembali. Kebijakan {policy}.
                </label>
              </>
            )}
            {dialog.kind === "stage" && (
              <p>
                {dialog.label} · Ubah status resmi menjadi {stages[dialog.stage]}? Perubahan ini
                terlihat oleh pihak terkait.
              </p>
            )}
            {alert}
            <button type="submit" disabled={busy} className="primary">
              {dialog.kind === "apply"
                ? "Kirim lamaran"
                : dialog.kind === "post"
                  ? "Kirim ke kampus"
                  : "Simpan"}
            </button>
            <button type="button" disabled={busy} onClick={() => show()}>
              Batal
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
