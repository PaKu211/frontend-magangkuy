import { type Kind, kinds } from "@mk/contracts/documents";
import { candidatePage } from "@mk/contracts/partner";
import { type Stage, stages } from "@mk/contracts/tracker";
import { ArrowLeft, BriefcaseBusiness, Mountain, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InternalDecision } from "./internal-application";
import { Modal } from "./panels";
import { internalDecision, readProfile, sessionChanged } from "./personal-client";
import "./account.css";

type Member = { id: string; name: string; enabled: boolean };
type Row = {
  id: string;
  title: string;
  version: number;
  company?: string;
  team?: Member[];
  state?: string;
  status?: Stage;
  name?: string;
  program?: string;
  stage?: Stage;
  files?: { id: string; kind: Kind; revision: number }[];
};
const [, , role, resource] = location.pathname.split("/");
const campus = role === "kampus";
const partner = role === "mitra";
const endpoint = campus
  ? `campuses/${encodeURIComponent(resource ?? "")}/staffing`
  : partner
    ? resource
      ? `partner/listings/${encodeURIComponent(resource)}/candidates`
      : "partner/assigned"
    : "applications";
const title = campus
  ? "Penugasan perekrut"
  : partner
    ? resource
      ? "Kandidat"
      : "Lowongan saya"
    : "Lamaran saya";
const inactive =
  "Sesi akun belum tersedia. Gunakan simulasi untuk mencoba alur dengan data contoh.";
class PortalError extends Error {}
async function request(path: string, init: RequestInit = {}) {
  const token = await window.magangkuySession?.();
  init.signal?.throwIfAborted();
  if (!token) throw new PortalError(inactive);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`/api/v1/${path}`, {
    ...init,
    headers,
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  if (!res.ok)
    throw new PortalError(
      res.status === 412
        ? "Penugasan sudah berubah. Periksa daftar terbaru."
        : [401, 403, 404].includes(res.status)
          ? "Akses tidak tersedia. Periksa sesi dan penugasan."
          : "Data akun belum tersedia.",
    );
  return res.json();
}
export default function Account() {
  const [actor, setActor] = useState("");
  const mutation = useRef<AbortController | null>(null);
  const [rows, show] = useState<Row[]>([]);
  const [error, fail] = useState("");
  const [loading, wait] = useState(true);
  const [revision, refresh] = useState(0);
  const [editing, edit] = useState<{ job: Row; member: Member } | null>(null);
  const [busy, lock] = useState(false);
  const [notice, say] = useState("");
  const [query, search] = useState("");
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh after an explicit reload or decision
  useEffect(() => {
    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      show([]);
      fail("");
      wait(true);
      edit(null);
      if (document.hidden) return;
      try {
        if (partner && resource && import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true") {
          const profile = await readProfile(current.signal);
          if (current.signal.aborted) return;
          setActor(profile.data.id);
        }
        let cursor: string | null = null;
        const results: Row[] = [];
        do {
          const data = await request(
            endpoint + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""),
            { signal: current.signal },
          );
          if (current.signal.aborted) return;
          if (partner && resource) {
            const page = candidatePage.parse(data);
            show(
              page.items.map(({ program, ...row }) => ({
                ...row,
                title: row.name,
                ...(program ? { program } : {}),
              })),
            );
            return;
          }
          results.push(...(data.staffing ?? data.items));
          cursor = data.nextCursor ?? null;
        } while (cursor);
        show(results);
      } catch (e) {
        if (!current.signal.aborted)
          fail(e instanceof PortalError ? e.message : "Koneksi terputus. Coba lagi.");
      } finally {
        if (!current.signal.aborted) wait(false);
      }
    };
    const clearSession = () => {
      controller?.abort();
      mutation.current?.abort();
      show([]);
      setActor("");
      search("");
      edit(null);
      say("");
      lock(false);
      wait(false);
      fail(inactive);
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) void load();
    };
    window.addEventListener(sessionChanged, clearSession);
    window.addEventListener("pagehide", clearSession);
    void load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pageshow", restore);
    return () => {
      controller?.abort();
      mutation.current?.abort();
      window.removeEventListener(sessionChanged, clearSession);
      window.removeEventListener("pagehide", clearSession);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("pageshow", restore);
    };
  }, [revision]);
  async function move(row: Row, next: Stage) {
    if (busy || !actor) return;
    const current = new AbortController();
    mutation.current = current;
    lock(true);
    try {
      await internalDecision(actor, row.id, row.version, next, crypto.randomUUID(), current.signal);
      if (!current.signal.aborted) say("Tahap kandidat diperbarui.");
    } catch {
      if (!current.signal.aborted)
        say("Keputusan belum terkonfirmasi. Periksa status terbaru dan penugasan.");
    } finally {
      if (!current.signal.aborted) {
        lock(false);
        refresh((n) => n + 1);
      }
    }
  }
  async function decide(reason: string) {
    if (!editing || busy || !reason.trim()) return;
    const { job, member } = editing;
    const current = new AbortController();
    mutation.current = current;
    lock(true);
    try {
      await request(
        `campuses/${encodeURIComponent(resource ?? "")}/listings/${encodeURIComponent(job.id)}/assignments`,
        {
          method: "PATCH",
          signal: current.signal,
          headers: { "Content-Type": "application/json", "If-Match": `"${job.version}"` },
          body: JSON.stringify({
            membershipId: member.id,
            grant: !member.enabled,
            reason: reason.trim(),
          }),
        },
      );
      if (!current.signal.aborted) say(member.enabled ? "Akses dicabut." : "Perekrut ditugaskan.");
    } catch (e) {
      if (current.signal.aborted) return;
      say(
        e instanceof PortalError && e.message.startsWith("Penugasan")
          ? e.message
          : "Keputusan belum terkonfirmasi. Periksa kembali daftar.",
      );
    } finally {
      if (!current.signal.aborted) {
        edit(null);
        lock(false);
        refresh((n) => n + 1);
      }
    }
  }
  const filtered = rows.filter((r) =>
    [r.title, r.company, r.name, r.program, ...(r.team ?? []).map((m) => m.name)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  return (
    <div className="account">
      <header>
        <div className="wrap">
          <a className="brand" href="/beranda">
            <Mountain />
            magangkuy
          </a>
          <span>
            <ShieldCheck size={17} />
            Ruang akun
          </span>
        </div>
      </header>
      <main className="wrap">
        <a href={partner && resource ? "/akun/mitra" : "/beranda"}>
          <ArrowLeft size={18} />
          {partner && resource ? "Lowongan saya" : "Beranda"}
        </a>
        <section>
          <div>
            <h1>{title}</h1>
            <p>
              {campus
                ? "Kelola akses kandidat untuk setiap posisi."
                : partner
                  ? "Hanya posisi yang ditugaskan kepadamu."
                  : "Pantau perkembangan setiap pengajuan."}
            </p>
          </div>
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => {
              say("");
              refresh((n) => n + 1);
            }}
          >
            <RefreshCw size={16} />
            Perbarui
          </button>
        </section>
        <p role="status">{loading ? "Memuat data akun…" : notice}</p>
        {error ? (
          <article>
            <p role="alert">{error}</p>
            {import.meta.env.MODE === "account" ? (
              <a href="/portal">Periksa peran dan MFA</a>
            ) : (
              <a href={campus ? "/kampus" : partner ? "/mitra" : "/simulasi-internal"}>
                Buka simulasi
              </a>
            )}
          </article>
        ) : (
          !loading && (
            <>
              <div className="accountTools">
                <input
                  type="search"
                  aria-label="Cari di daftar"
                  placeholder="Cari di daftar"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <strong aria-live="polite">
                  {filtered.length}{" "}
                  {partner && resource ? "kandidat" : campus || partner ? "posisi" : "lamaran"}
                </strong>
              </div>
              {!filtered.length && (
                <p>{query ? "Tidak ada hasil yang cocok." : "Belum ada data untuk akun ini."}</p>
              )}
              {filtered.map((r) => (
                <article key={r.id}>
                  <div className="accountRow">
                    <BriefcaseBusiness aria-hidden="true" />
                    <div>
                      <h2>{r.title ?? r.name}</h2>
                      <p>{r.company ?? r.program}</p>
                    </div>
                    {partner && !resource ? (
                      <a href={`/akun/mitra/${encodeURIComponent(r.id)}`}>Lihat kandidat</a>
                    ) : r.status || r.stage ? (
                      <strong>{stages[(r.status ?? r.stage) as Stage]}</strong>
                    ) : null}
                  </div>
                  {partner && resource && r.files && (
                    <p>
                      Lampiran yang dibagikan:{" "}
                      {r.files.map((file) => `${kinds[file.kind]} v${file.revision}`).join(", ") ||
                        "tidak ada"}
                    </p>
                  )}
                  {partner && resource && actor && r.stage && (
                    <InternalDecision
                      key={r.version}
                      stage={r.stage}
                      student={false}
                      label={r.title}
                      busy={busy}
                      decide={(next) => void move(r, next)}
                    />
                  )}
                  {r.team?.map((member) => (
                    <div className="accountRow" key={member.id}>
                      <div>
                        <b>{member.name}</b>
                        <p>{member.enabled ? "Memiliki akses" : "Tanpa akses"}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!member.enabled && r.state !== "published"}
                        className={member.enabled ? "" : "primary"}
                        onClick={() => edit({ job: r, member })}
                      >
                        {member.enabled ? "Cabut akses" : "Tugaskan"}
                      </button>
                    </div>
                  ))}
                  {r.team?.length === 0 && <p>Belum ada perekrut aktif.</p>}
                </article>
              ))}
            </>
          )
        )}
      </main>
      {editing && (
        <Modal
          title={editing.member.enabled ? "Cabut akses" : "Tugaskan perekrut"}
          close={() => {
            if (!busy) edit(null);
          }}
        >
          <form
            className="panelbody"
            onSubmit={(e) => {
              e.preventDefault();
              void decide(String(new FormData(e.currentTarget).get("reason")));
            }}
          >
            <p>
              {editing.member.name} · {editing.job.title}
            </p>
            <label>
              Alasan keputusan
              <input name="reason" required pattern={".*\\S.*"} maxLength={600} />
            </label>
            <button className="primary" type="submit" disabled={busy}>
              Simpan keputusan
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
