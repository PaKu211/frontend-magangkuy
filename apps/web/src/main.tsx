import { allowed } from "@mk/contracts/reminders";
import { Bell, BellPlus, BriefcaseBusiness, Files, House } from "lucide-react";
import { useReminders } from "./reminder-store";
import { readEntries, track } from "./tab-store";
import "@fontsource-variable/plus-jakarta-sans";
import "@mk/ui/tokens.css";
import {
  exampleDate,
  facets,
  filterJobs,
  type Job,
  keys,
  label,
  sorts,
} from "@mk/contracts/catalog";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Clock3,
  Columns2,
  Compass,
  MapPin,
  Mountain,
  Search,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Company,
  Compare,
  Details,
  Due,
  date,
  Filters,
  flip,
  Logo,
  Modal,
  money,
  Save,
} from "./panels";
import "./style.css";
import "./tracker.css";

const Campus = lazy(() => import("./campus"));
const Partner = lazy(() => import("./partner"));
const Documents = lazy(() => import("./documents"));
const Notifications = lazy(() => import("./reminders"));
const Home = lazy(() => import("./home"));
const Tracker = lazy(() => import("./tracker").then((m) => ({ default: m.Tracker })));
const storeKey = "mk:example:saved:v1";
function bookmarks(): string[] {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(storeKey) ?? "[]");
    return Array.isArray(raw)
      ? [...new Set(raw.filter((s): s is string => typeof s === "string"))]
      : [];
  } catch {
    return [];
  }
}
const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
function App() {
  const [live, setLive] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [attempt, retry] = useState(0);
  const [saved, setSaved] = useState(bookmarks);
  const [compared, setCompared] = useState<string[]>([]);
  const [notice, notify] = useState<{ message: string; undo?: string } | null>(null);
  const [url, setUrl] = useState(() => new URL(location.href));
  const [panel, setPanel] = useState<"filters" | "compare" | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      setStatus("loading");
      const all: Job[] = [];
      let persistent = false;
      const seen = new Set<string>();
      let cursor: string | null = null;
      do {
        const r = await fetch(
          `/api/v1/listings?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
          { signal: ctrl.signal, cache: attempt > 0 ? "reload" : "default" },
        );
        if (!r.ok) throw Error();
        const data: { persistent?: boolean; items: Job[]; nextCursor: string | null } =
          await r.json();
        persistent = !!data.persistent;
        for (const row of data.items) {
          if (seen.has(row.id)) throw Error();
          seen.add(row.id);
          all.push(row);
        }
        if (data.nextCursor && data.nextCursor === cursor) throw Error();
        cursor = data.nextCursor;
      } while (cursor);
      if (!ctrl.signal.aborted) {
        setLive(persistent);
        setJobs(all);
        setStatus("ready");
      }
    }
    load().catch(() => {
      if (!ctrl.signal.aborted) setStatus("error");
    });
    return () => ctrl.abort();
  }, [attempt]);
  useEffect(() => {
    function pop() {
      setPanel(null);
      setUrl(new URL(location.href));
    }
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(null), 5500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!live || status !== "ready") return;
    const now = Date.now();
    const next = Math.min(
      86400000 - ((now + 25200000) % 86400000),
      ...jobs.flatMap((j) =>
        j.live?.closesAt && !j.live.expired
          ? [Math.max(30000, Date.parse(j.live.closesAt) - now)]
          : [],
      ),
    );
    const timer = window.setTimeout(() => retry((n) => n + 1), next + 500);
    return () => clearTimeout(timer);
  }, [jobs, status, live]);
  const p = url.searchParams;
  const center = useReminders(jobs, saved, status === "ready");
  const docs = url.pathname === "/dokumen";
  const alerts = url.pathname === "/notifikasi";
  const home = url.pathname === "/beranda";
  const tracking = url.pathname === "/lamaran" || url.pathname.startsWith("/lamaran/");
  const [saveError, setSaveError] = useState("");
  const collection = url.pathname === "/tersimpan";
  const base = collection ? jobs.filter((j) => saved.includes(j.id)) : jobs;
  const results = filterJobs(base, p);
  const detailId = url.pathname.startsWith("/lowongan/") ? url.pathname.slice(10) : null;
  const detail = jobs.find((j) => j.id === detailId);
  const filters = keys.flatMap((k) => p.getAll(k).map((v) => ({ k, v })));
  const q = p.get("q") ?? "";
  function go(path: string, replace = false, fromList = false) {
    const next = new URL(path, location.origin);
    if (replace) history.replaceState(null, "", next);
    else history.pushState({ fromList }, "", next);
    setUrl(next);
    if (!replace || path.startsWith("/lamaran/")) window.scrollTo(0, 0);
    setPanel(null);
  }
  function params(next: URLSearchParams) {
    go(url.pathname + (next.size ? `?${next.toString()}` : ""), true);
  }
  function change(k: string, v: string) {
    const next = new URLSearchParams(p);
    if (v) next.set(k, v);
    else next.delete(k);
    params(next);
  }
  function close() {
    if (detailId !== null) {
      if (history.state?.fromList) history.back();
      else go("/jelajah", true);
    } else setPanel(null);
  }
  function save(id: string) {
    const next = toggle(saved, id);
    setSaved(next);
    try {
      sessionStorage.setItem(storeKey, JSON.stringify(next));
      notify(
        saved.includes(id)
          ? {
              message: center.items.some((r) => r.target === `job:${id}`)
                ? "Lowongan dilepas. Pengingatnya dihapus permanen."
                : "Lowongan dilepas",
              undo: id,
            }
          : { message: "Lowongan tersimpan di tab ini" },
      );
    } catch {
      notify({ message: "Penyimpanan tab tidak tersedia. Pilihan hanya bertahan di halaman ini." });
    }
  }
  const compare = (id: string) =>
    setCompared((prev) => (prev.includes(id) || prev.length < 3 ? toggle(prev, id) : prev));
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="/jelajah">
            <Mountain />
            magangkuy
          </a>
          <nav aria-label="Navigasi utama">
            <button type="button" aria-pressed={home} onClick={() => go("/beranda")}>
              <House />
              Beranda
            </button>
            <button
              type="button"
              aria-pressed={!collection && !tracking && !home && !alerts && !docs}
              onClick={() => go("/jelajah")}
            >
              <Compass />
              Jelajah
            </button>
            <button
              type="button"
              aria-label={`Tersimpan (${saved.length})`}
              aria-pressed={collection}
              onClick={() => go("/tersimpan")}
            >
              <Bookmark />
              <span className="savedNav">Tersimpan ({saved.length})</span>
              <span className="shortNav">Simpan</span>
            </button>
            <button type="button" aria-pressed={tracking} onClick={() => go("/lamaran")}>
              <BriefcaseBusiness />
              Lamaran
            </button>
            <button type="button" aria-pressed={docs} onClick={() => go("/dokumen")}>
              <Files />
              Dokumen
            </button>
          </nav>
          <div className="topActions">
            <button
              type="button"
              className="bell"
              aria-label={`Notifikasi (${center.unread} belum dibaca)`}
              aria-pressed={alerts}
              onClick={() => go("/notifikasi")}
            >
              <Bell />
              {center.unread > 0 && <b>{center.unread}</b>}
            </button>
            <button
              type="button"
              className="compare"
              aria-label={`Bandingkan pilihan (${compared.length})`}
              onClick={() => setPanel("compare")}
            >
              <Columns2 />
              <span>Bandingkan</span>
              {compared.length > 0 && <b>{compared.length}</b>}
            </button>
          </div>
        </div>
      </header>
      {docs ? (
        <Suspense fallback={<p className="wrap">Memuat dokumen…</p>}>
          <Documents go={go} />
        </Suspense>
      ) : alerts ? (
        <Suspense fallback={<p className="wrap">Memuat notifikasi…</p>}>
          <Notifications
            center={center}
            initial={p.get("buat")}
            go={go}
            status={status}
            reload={() => retry((n) => n + 1)}
          />
        </Suspense>
      ) : home ? (
        <Suspense fallback={<p className="wrap">Memuat beranda…</p>}>
          <Home
            center={center}
            jobs={jobs}
            saved={saved}
            go={go}
            status={status}
            retry={() => retry((n) => n + 1)}
          />
        </Suspense>
      ) : tracking ? (
        <Suspense fallback={<p className="wrap">Memuat lamaran…</p>}>
          <Tracker jobs={jobs} url={url} go={go} />
        </Suspense>
      ) : (
        <main className="wrap">
          <section className="hero">
            <h1>{collection ? "Lowongan tersimpan" : "Cari tempat magangmu"}</h1>
            <p>
              {collection
                ? "Pilihanmu tersimpan selama tab ini terbuka."
                : "Temukan posisi yang sesuai dengan minat dan jadwal kuliahmu."}
            </p>
            <div className="search">
              <Search />
              <input
                maxLength={160}
                type="search"
                aria-label="Cari lowongan"
                placeholder="Cari lowongan"
                value={q}
                onChange={(e) => change("q", e.target.value)}
              />
              <button type="button" className="primary" onClick={() => setPanel("filters")}>
                <SlidersHorizontal />
                Filter{filters.length > 0 ? ` (${filters.length})` : ""}
              </button>
            </div>
          </section>
          <div className="quick">
            {["Remote", "Hybrid", "Onsite"].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={p.has("mode", m)}
                onClick={() => params(flip(p, "mode", m))}
              >
                {p.has("mode", m) && <Check />}
                {m}
              </button>
            ))}
            {filters
              .filter((f) => f.k !== "mode")
              .map(({ k, v }) => (
                <button
                  key={k + v}
                  type="button"
                  aria-pressed="true"
                  onClick={() => params(flip(p, k, v))}
                >
                  {facets[k]} · {label(k, v)}
                  <X />
                </button>
              ))}
            {!!(filters.length || q) && (
              <button type="button" className="reset" onClick={() => params(new URLSearchParams())}>
                Reset semua
              </button>
            )}
          </div>
          <div className="heading">
            <h2 aria-live="polite">
              {status === "ready"
                ? `${results.length} lowongan`
                : status === "error"
                  ? "Katalog tidak tersedia"
                  : "Memuat…"}
            </h2>
            <div className="sort">
              <select
                aria-label="Urutkan"
                value={p.get("sort") ?? "newest"}
                onChange={(e) => change("sort", e.target.value)}
              >
                {Object.entries(sorts).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
          </div>
          {live ? (
            <div className="catalogSource">
              <span>Katalog mitra · Waktu Indonesia Barat</span>
              <button
                type="button"
                disabled={status === "loading"}
                onClick={() => retry((n) => n + 1)}
              >
                Perbarui katalog
              </button>
            </div>
          ) : (
            status === "ready" && (
              <p className="demo">Data contoh · Simulasi {date(exampleDate)} WIB</p>
            )
          )}
          {status === "loading" ? (
            <div className="grid" aria-busy="true">
              <div className="sk" />
              <div className="sk" />
              <div className="sk" />
            </div>
          ) : status === "error" ? (
            <div className="empty">
              <p>Katalog belum berhasil dimuat.</p>
              <button type="button" onClick={() => retry(attempt + 1)}>
                Coba lagi
              </button>
            </div>
          ) : (
            <>
              <div className="grid">
                {results.map((j) => {
                  const href = `/lowongan/${j.id}`;
                  const picked = compared.includes(j.id);
                  return (
                    <article key={j.id}>
                      <div className="identity">
                        <Logo j={j} />
                        <div>
                          <h3>
                            <a
                              href={href}
                              onClick={(e) => {
                                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                                e.preventDefault();
                                go(href, false, true);
                              }}
                            >
                              {j.title}
                            </a>
                          </h3>
                          <Company j={j} />
                        </div>
                        <Save j={j} active={saved.includes(j.id)} toggle={() => save(j.id)} />
                      </div>
                      <div className="meta">
                        <span>
                          <MapPin />
                          {j.city}
                        </span>
                        <span>
                          <Clock3 />
                          {j.durationWeeks
                            ? `${j.durationWeeks} minggu`
                            : "Durasi belum disebutkan"}
                        </span>
                        <b>{j.mode}</b>
                      </div>
                      <div className="pay">
                        <Wallet />
                        {money(j)}
                      </div>
                      <div className="tags">
                        {j.skills.map((s) => (
                          <span key={s}>{s}</span>
                        ))}
                      </div>
                      <div className="bottom">
                        <Due j={j} />
                        <button
                          type="button"
                          aria-pressed={picked}
                          disabled={!picked && compared.length === 3}
                          aria-label={`Bandingkan ${j.title}`}
                          onClick={() => compare(j.id)}
                        >
                          {picked ? <Check /> : <Columns2 />}
                          {picked ? "Dipilih" : "Bandingkan"}
                        </button>
                      </div>
                      {collection &&
                        center.list.some(
                          (t) => t.key === `job:${j.id}` && allowed(t, "apply", Date.now()),
                        ) && (
                          <button type="button" onClick={() => go(`/notifikasi?buat=job:${j.id}`)}>
                            <BellPlus />
                            Atur pengingat
                          </button>
                        )}
                    </article>
                  );
                })}
              </div>
              {!results.length && (
                <div className="empty">
                  <p>
                    {q || filters.length
                      ? "Tidak ada yang cocok."
                      : collection
                        ? "Belum ada lowongan tersimpan."
                        : "Belum ada lowongan."}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      q || filters.length ? params(new URLSearchParams()) : go("/jelajah")
                    }
                  >
                    {q ? "Hapus pencarian" : filters.length ? "Hapus filter" : "Jelajahi lowongan"}
                    <ArrowRight />
                  </button>
                </div>
              )}
            </>
          )}
          <footer>Magangkuy · Pilihan tersimpan di tab ini saja.</footer>
        </main>
      )}
      <div className="srAlert" role="status">
        {center.unread > 0 ? `${center.unread} notifikasi belum dibaca` : ""}
      </div>
      {notice && (
        <div role="status" className="toast">
          {notice.message}
          {notice.undo && (
            <button type="button" onClick={() => save(notice.undo ?? "")}>
              Urungkan
            </button>
          )}
        </div>
      )}
      {!docs && !alerts && !home && !tracking && compared.length > 0 && (
        <div className="tray">
          <button type="button" onClick={() => setCompared([])}>
            Reset
          </button>
          <button type="button" className="primary" onClick={() => setPanel("compare")}>
            Bandingkan ({compared.length}/3)
            <ArrowRight />
          </button>
        </div>
      )}
      {panel === "filters" && (
        <Modal title="Filter lowongan" close={close}>
          <Filters
            jobs={jobs}
            base={base}
            p={p}
            commit={(next) => {
              params(next);
              setPanel(null);
            }}
          />
        </Modal>
      )}
      {panel === "compare" && (
        <Modal title="Bandingkan lowongan" close={close} wide>
          <Compare jobs={jobs} ids={compared} toggle={compare} />
        </Modal>
      )}
      {detailId !== null && status === "ready" && (
        <Modal title="Detail lowongan" close={close}>
          {detail ? (
            <>
              <Details j={detail} />
              {saveError && <p role="alert">{saveError}</p>}
              <div className="actions">
                <button type="button" onClick={close}>
                  Kembali
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    try {
                      track(detail);
                      setSaveError("");
                      go(`/lamaran/${detail.id}`, true);
                    } catch {
                      setSaveError("Penyimpanan penuh. Ekspor lamaran terlebih dahulu.");
                    }
                  }}
                >
                  {readEntries().some((r) => r.id === detail.id)
                    ? "Lihat lamaran"
                    : "Catat lamaran"}
                </button>
                <Save
                  j={detail}
                  active={saved.includes(detail.id)}
                  toggle={() => save(detail.id)}
                />
              </div>
            </>
          ) : (
            <p className="panelbody">Lowongan tidak ditemukan.</p>
          )}
        </Modal>
      )}
    </>
  );
}
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    ["/kampus", "/mitra", "/simulasi-internal"].includes(location.pathname) ? (
      <Suspense fallback={<p role="status">Memuat ruang simulasi…</p>}>
        {location.pathname === "/kampus" ? (
          <Campus />
        ) : (
          <Partner student={location.pathname === "/simulasi-internal"} />
        )}
      </Suspense>
    ) : (
      <App />
    ),
  );
