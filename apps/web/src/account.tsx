import { type Stage, stages } from "@mk/contracts/tracker";
import { ArrowLeft, BriefcaseBusiness, Mountain, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Modal } from "./panels";
import type { Api } from "./secure-api";
import "./account.css";

declare global {
  interface Window {
    magangkuySession?: () => Promise<string | null>;
  }
}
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
  if (!token) throw new PortalError(inactive);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`/api/v1/${path}`, {
    ...init,
    headers,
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
export default function Account({ api }: { api?: Api }) {
  const send: typeof request = api?.read ?? request;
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
        let cursor: string | null = null;
        const results: Row[] = [];
        do {
          const data = await send(
            endpoint + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""),
            { signal: current.signal },
          );
          if (current.signal.aborted) return;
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
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) void load();
    };
    void load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pageshow", restore);
    return () => {
      controller?.abort();
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("pageshow", restore);
    };
  }, [revision, send]);
  async function decide(reason: string) {
    if (!editing || busy || !reason.trim()) return;
    const { job, member } = editing;
    lock(true);
    try {
      await send(
        `campuses/${encodeURIComponent(resource ?? "")}/listings/${encodeURIComponent(job.id)}/assignments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "If-Match": `"${job.version}"` },
          body: JSON.stringify({
            membershipId: member.id,
            grant: !member.enabled,
            reason: reason.trim(),
          }),
        },
      );
      say(member.enabled ? "Akses dicabut." : "Perekrut ditugaskan.");
    } catch (e) {
      say(
        e instanceof PortalError && e.message.startsWith("Penugasan")
          ? e.message
          : "Keputusan belum terkonfirmasi. Periksa kembali daftar.",
      );
    } finally {
      edit(null);
      lock(false);
      refresh((n) => n + 1);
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
      {!api && (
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
      )}
      <main className="wrap">
        <a href={partner && resource ? "/akun/mitra" : api ? "/" : "/beranda"}>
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
            {!api && (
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
