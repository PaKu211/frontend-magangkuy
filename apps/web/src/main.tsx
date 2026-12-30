import { monitor } from "@mk/contracts/monitor";
import { allowed } from "@mk/contracts/reminders";
import { current, stages } from "@mk/contracts/tracker";
import { Bell, BellPlus, BriefcaseBusiness, Files, House, UserRound } from "lucide-react";
import { Access } from "./access";
import { getItem, identity, initialize, setItem } from "./cloud-store";
import { listingId } from "./listing-route";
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
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { JobCover } from "./job-cover";
import { dynamicFacetOptions } from "./job-media";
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
import "./public.css";
import "./tracker.css";
import "./catalog-relay.css";

const publicSite = import.meta.env.MODE === "public";
const Relay = publicSite ? () => null : lazy(() => import("./relay"));
const Account = publicSite ? () => null : lazy(() => import("./account"));
const Campus = publicSite ? () => null : lazy(() => import("./campus"));
const Publishing = publicSite ? () => null : lazy(() => import("./publishing"));
const RolePortal = publicSite ? () => null : lazy(() => import("./role-portal"));
const Announcements = publicSite
  ? () => null
  : lazy(() => import("./publishing").then((m) => ({ default: m.Announcements })));
const Partner = publicSite ? () => null : lazy(() => import("./partner"));
const Documents = publicSite ? () => null : lazy(() => import("./documents"));
const Notifications = lazy(() => import("./reminders"));
const Home = publicSite ? () => null : lazy(() => import("./home"));
const Workspace = publicSite ? () => null : lazy(() => import("./workspace"));
const Guide = publicSite ? () => null : lazy(() => import("./guide"));
const Auth = publicSite ? () => null : lazy(() => import("./auth"));
const LoginPage = publicSite ? () => null : lazy(() => import("./login-page"));
const Tracker = lazy(() => import("./tracker").then((m) => ({ default: m.Tracker })));
const storeKey = "mk:example:saved:v1";
const loadingSlots = Array.from({ length: 12 }, (_, index) => `catalog-skeleton-${index}`);
function bookmarks(): string[] {
  try {
    const raw: unknown = JSON.parse(getItem(storeKey) ?? "[]");
    return Array.isArray(raw)
      ? [...new Set(raw.filter((s): s is string => typeof s === "string"))]
      : [];
  } catch {
    return [];
  }
}
const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
type Page = {
  persistent?: boolean;
  items: Job[];
  nextCursor: string | null;
  total?: number;
  facets?: Record<string, string[]>;
};
async function readPage(params: URLSearchParams, signal: AbortSignal): Promise<Page> {
  const r = await fetch(publicSite ? "/api/v1/listings" : `/api/v1/listings?${params}`, {
    signal,
    cache: "no-store",
  });
  if (!r.ok) {
    if (r.status >= 500)
      void report?.("catalog_failure", r.headers.get("x-request-id") ?? undefined);
    throw Error();
  }
  const result = await r.json();
  if (publicSite && result.persistent !== true) throw Error("Public catalog unavailable");
  return result;
}
function searchParams(query: string) {
  const p = new URLSearchParams(query);
  for (const k of [...p.keys()]) if (!["q", "sort", ...keys].includes(k)) p.delete(k);
  p.set("limit", "18");
  return p;
}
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
  const [page, setPage] = useState<Page | null>(null);
  const [pending, setPending] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const focusAfterLoad = useRef<string | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const query =
    !publicSite &&
    live &&
    (["/", "/jelajah"].includes(url.pathname) || url.pathname.startsWith("/lowongan/"))
      ? url.search
      : "";
  const requestedId = listingId(url.searchParams.get("lowongan"))?.toLowerCase();
  const initialDetail = useRef(
    location.pathname.startsWith("/lowongan/")
      ? location.pathname.slice(10)
      : location.pathname === "/ruang-kerja" || import.meta.env.MODE === "account"
        ? (requestedId ?? "")
        : "",
  );
  const pinned = useRef<string[]>([]);
  pinned.current = [...saved, ...compared];
  // biome-ignore lint/correctness/useExhaustiveDependencies: manual refresh restarts the same query
  useEffect(() => {
    const ctrl = new AbortController();
    request.current = ctrl;
    focusAfterLoad.current = undefined;
    setPending(false);
    setMoreError(false);
    setStatus("loading");
    async function load() {
      const data = await readPage(searchParams(query), ctrl.signal);
      const all = new Map(data.items.map((j) => [j.id, j]));
      if (data.persistent) {
        const ids = [
          ...new Set([
            ...pinned.current,
            ...readEntries()
              .filter((x) => !x.external)
              .map((x) => x.id),
            initialDetail.current,
          ]),
        ].filter((id) => /^[a-f0-9-]{36}$/i.test(id) && !all.has(id));
        for (let i = 0; i < ids.length; i += 50) {
          const refs = new URLSearchParams();
          for (const id of ids.slice(i, i + 50)) refs.append("ref", id);
          const extra = await readPage(refs, ctrl.signal);
          for (const j of extra.items) all.set(j.id, j);
        }
      }
      if (ctrl.signal.aborted) return;
      setLive(!!data.persistent);
      setPage(data);
      setJobs([...all.values()]);
      setStatus("ready");
    }
    const timer = setTimeout(
      () =>
        load().catch(() => {
          if (!ctrl.signal.aborted) setStatus("error");
        }),
      query ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, attempt]);
  async function more() {
    const signal = request.current?.signal;
    if (!signal || signal.aborted || !page?.nextCursor || pending) return;
    setPending(true);
    setMoreError(false);
    try {
      const params = searchParams(query);
      params.set("cursor", page.nextCursor);
      const next = await readPage(params, signal);
      if (signal.aborted) return;
      if (!next.persistent || next.nextCursor === page.nextCursor) throw Error();
      const added = next.items.filter((j) => !page.items.some((old) => old.id === j.id));
      setPage({ ...next, items: [...page.items, ...added] });
      setJobs((prev) => [...new Map([...prev, ...added].map((j) => [j.id, j])).values()]);
      focusAfterLoad.current = added[0]?.id;
    } catch {
      if (!signal.aborted) setMoreError(true);
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }
  useEffect(() => {
    function pop() {
      const y = history.state?.listScroll;
      if (typeof y === "number") requestAnimationFrame(() => window.scrollTo(0, y));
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
  const docs = !publicSite && url.pathname === "/dokumen";
  const alerts = url.pathname === "/notifikasi";
  const home = !publicSite && url.pathname === "/beranda";
  const workspace =
    !publicSite && (import.meta.env.MODE === "account" || url.pathname === "/ruang-kerja");
  const guide = !publicSite && url.pathname === "/panduan";
  const tracking = url.pathname === "/lamaran" || url.pathname.startsWith("/lamaran/");
  const [saveError, setSaveError] = useState("");
  const collection = url.pathname === "/tersimpan";
  const entries = new Map(readEntries().map((row) => [row.id, row]));
  const progress = collection ? p.get("progress") : null;
  const group = progress === "tracked" || progress === "untracked" ? progress : "";
  const bookmarksInCatalog = collection ? jobs.filter((j) => saved.includes(j.id)) : [];
  const missing = collection ? saved.length - bookmarksInCatalog.length : 0;
  const trackedCount = bookmarksInCatalog.filter((j) => entries.has(j.id)).length;
  const base = !collection
    ? jobs
    : group
      ? bookmarksInCatalog.filter((j) => entries.has(j.id) === (group === "tracked"))
      : bookmarksInCatalog;
  const remote = live && !collection && !!page?.facets;
  const results = remote ? page.items : filterJobs(base, p);
  const detailId = url.pathname.startsWith("/lowongan/") ? url.pathname.slice(10) : null;
  const detail = jobs.find((j) => j.id === detailId);
  const section = guide
    ? "Panduan"
    : workspace
      ? "Ruang kerja"
      : home
        ? "Beranda"
        : docs
          ? "Dokumen"
          : tracking
            ? "Lamaran"
            : alerts
              ? "Notifikasi"
              : collection
                ? "Tersimpan"
                : "Jelajah";
  useEffect(() => {
    document.title = `${detail?.title ?? section} · Magangkuy`;
  }, [detail?.title, section]);
  const filters = keys.flatMap((k) => p.getAll(k).map((v) => ({ k, v })));
  const quickModes = dynamicFacetOptions(jobs, "mode", remote ? page.facets : undefined);
  const quickFields = dynamicFacetOptions(jobs, "field", remote ? page.facets : undefined);
  const q = p.get("q") ?? "";
  function go(path: string, replace = false, fromList = false) {
    const next = new URL(path, location.origin);
    if (replace) history.replaceState(null, "", next);
    else {
      if (fromList) history.replaceState({ ...history.state, listScroll: window.scrollY }, "");
      history.pushState({ fromList }, "", next);
    }
    setUrl(next);
    if (!path.startsWith("/lowongan/") && (!replace || path.startsWith("/lamaran/")))
      window.scrollTo(0, 0);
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
  function emptyResults() {
    if (q)
      return {
        message: "Tidak ada yang cocok.",
        label: "Hapus pencarian",
        action: () => change("q", ""),
      };
    if (filters.length)
      return {
        message: "Tidak ada yang cocok.",
        label: "Hapus filter",
        action: () => {
          const next = new URLSearchParams(p);
          for (const key of keys) next.delete(key);
          params(next);
        },
      };
    if (group && bookmarksInCatalog.length)
      return {
        message:
          group === "tracked"
            ? "Belum ada simpanan yang dicatat di Lamaran."
            : "Semua simpanan yang tersedia sudah dicatat di Lamaran.",
        label: "Lihat semua simpanan",
        action: () => change("progress", ""),
      };
    return {
      message:
        missing > 0
          ? "Belum ada simpanan yang bisa ditampilkan."
          : collection
            ? "Belum ada lowongan tersimpan."
            : "Belum ada lowongan.",
      label: "Jelajahi lowongan",
      action: () => go("/jelajah"),
    };
  }
  const empty = results.length ? null : emptyResults();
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
      setItem(storeKey, JSON.stringify(next));
      notify(
        saved.includes(id)
          ? {
              message: center.items.some((r) => r.target === `job:${id}`)
                ? "Lowongan dilepas. Pengingatnya dihapus permanen."
                : "Lowongan dilepas",
              undo: id,
            }
          : {
              message: identity()
                ? "Lowongan ditambahkan ke simpanan"
                : "Lowongan tersimpan di tab ini",
            },
      );
    } catch {
      notify({ message: "Penyimpanan tab tidak tersedia. Pilihan hanya bertahan di halaman ini." });
    }
  }
  const compare = (id: string) =>
    setCompared((prev) => (prev.includes(id) || prev.length < 3 ? toggle(prev, id) : prev));
  const workspaceProps = {
    requestedId,
    selected:
      live && status === "ready" && requestedId
        ? jobs.find((job) => job.id.toLowerCase() === requestedId)
        : undefined,
    catalogStatus: status,
    retryCatalog: () => retry((n) => n + 1),
  };
  if (import.meta.env.MODE === "account")
    return (
      <Suspense fallback={<p role="status">Memuat ruang kerja…</p>}>
        <Workspace {...workspaceProps} />
      </Suspense>
    );
  return (
    <>
      <button
        type="button"
        className="skipContent"
        onClick={() => {
          const main = document.querySelector("main");
          if (main) {
            main.tabIndex = -1;
            main.focus();
          }
        }}
      >
        Lewati ke konten utama
      </button>
      {!publicSite && (
        <div className="campusIdentity">
          <div className="wrap">
            <span className="campusIdentityName">
              <b>ITTS</b>
              <span>Institut Teknologi Tangerang Selatan</span>
            </span>
            <a href="/panduan">
              Panduan magang <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
      <header>
        <div className="wrap bar">
          <a className="brand" href="/jelajah">
            <Mountain />
            magangkuy
          </a>
          <nav aria-label="Navigasi utama">
            {!publicSite && (
              <>
                <button type="button" aria-pressed={home} onClick={() => go("/beranda")}>
                  <House />
                  Beranda
                </button>
                <button type="button" aria-pressed={workspace} onClick={() => go("/ruang-kerja")}>
                  <UserRound />
                  Ruang kerja
                </button>
              </>
            )}
            <button
              type="button"
              aria-pressed={
                !collection && !tracking && !home && !alerts && !docs && !workspace && !guide
              }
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
            {!publicSite && (
              <button type="button" aria-pressed={docs} onClick={() => go("/dokumen")}>
                <Files />
                Dokumen
              </button>
            )}
          </nav>
          <div className="topActions">
            {publicSite && <Access />}
            {!publicSite && (
              <a
                href={
                  import.meta.env.MODE === "demo" && import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
                    ? "https://magangkuy-accounts.mlar.workers.dev/masuk"
                    : "/masuk"
                }
                className="loginNavBtn"
              >
                Masuk
              </a>
            )}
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
      {guide ? (
        <Suspense
          fallback={
            <p className="wrap" role="status">
              Memuat panduan…
            </p>
          }
        >
          <Guide />
        </Suspense>
      ) : workspace ? (
        <Suspense
          fallback={
            <p className="wrap" role="status">
              Memuat ruang kerja…
            </p>
          }
        >
          <Workspace {...workspaceProps} />
        </Suspense>
      ) : docs ? (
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
          <section className={collection ? "hero heroSaved" : "hero heroShowcase"}>
            <div className="heroCopy">
              <span className="catalogEyebrow">
                {collection
                  ? "PILIHAN MAGANGMU"
                  : publicSite
                    ? "MAGANG DI INDONESIA"
                    : "TEMUKAN LANGKAH BERIKUTNYA"}
              </span>
              <h1>
                {collection
                  ? "Lowongan tersimpan"
                  : publicSite
                    ? "Temukan magang yang tepat"
                    : "Cari tempat magangmu"}
              </h1>
              <p>
                {collection
                  ? identity()
                    ? "Buka pilihanmu di perangkat lain dengan akun yang sama."
                    : "Pilihanmu tersimpan selama tab ini terbuka. Tandai atau siapkan lamaran kapan saja."
                  : publicSite
                    ? "Bandingkan posisi, baca ringkasan AI, dan pantau lamaranmu."
                    : "Bandingkan uang saku, sistem kerja, dan tenggat pendaftaran dalam satu katalog terstruktur."}
              </p>
              <div className="search">
                <Search aria-hidden="true" />
                <input
                  maxLength={160}
                  type="search"
                  aria-label="Cari lowongan"
                  placeholder={publicSite ? "Posisi atau kota" : "Posisi, keahlian, atau kota"}
                  value={q}
                  onChange={(e) => change("q", e.target.value)}
                />
                <button type="button" className="primary" onClick={() => setPanel("filters")}>
                  <SlidersHorizontal aria-hidden="true" />
                  Filter{filters.length > 0 ? ` (${filters.length})` : ""}
                </button>
              </div>
            </div>
            {!collection && (
              <div className="heroMedia" aria-hidden="true">
                <img src="/hero-campus.jpg" alt="" referrerPolicy="no-referrer" />
              </div>
            )}
          </section>
          {collection && status === "ready" && (
            <>
              <fieldset className="savedProgress">
                <legend>Catatan di Lamaran</legend>
                <div>
                  {(
                    [
                      ["", "Semua", bookmarksInCatalog.length],
                      ["untracked", "Belum dicatat", bookmarksInCatalog.length - trackedCount],
                      ["tracked", "Sudah dicatat", trackedCount],
                    ] as const
                  ).map(([value, label, count]) => (
                    <button
                      key={value}
                      className="savedGroup"
                      type="button"
                      aria-pressed={group === value}
                      onClick={() => change("progress", value)}
                    >
                      {label} <strong>{count}</strong>
                    </button>
                  ))}
                </div>
                <p>
                  Jumlah dihitung sebelum pencarian dan filter. Catatan termasuk tahap persiapan.
                </p>
              </fieldset>
              {missing > 0 && (
                <div className="savedMissing" role="status">
                  <span>
                    {missing} simpanan belum ditemukan di katalog saat ini. Simpananmu tetap ada.
                  </span>
                  <button type="button" onClick={() => retry((n) => n + 1)}>
                    Periksa lagi
                  </button>
                </div>
              )}
            </>
          )}
          <div className="quick" aria-busy={!collection && status === "loading"}>
            {publicSite && (
              <button
                type="button"
                aria-pressed={!p.has("mode")}
                onClick={() => {
                  const next = new URLSearchParams(p);
                  next.delete("mode");
                  params(next);
                }}
              >
                Semua
              </button>
            )}
            {(quickModes.length ? quickModes : ["Hybrid", "Onsite", "Remote"]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={p.has("mode", m)}
                onClick={() => params(flip(p, "mode", m))}
              >
                {p.has("mode", m) && <Check aria-hidden="true" />}
                {m}
              </button>
            ))}
            {!publicSite && !collection && (
              <>
                <button
                  type="button"
                  aria-pressed={p.has("payType", "paid")}
                  onClick={() => params(flip(p, "payType", "paid"))}
                >
                  {p.has("payType", "paid") ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Wallet aria-hidden="true" />
                  )}
                  Berbayar
                </button>
                <button
                  type="button"
                  aria-label="Tutup dalam 7 hari"
                  aria-pressed={p.has("deadline", "soon")}
                  onClick={() => params(flip(p, "deadline", "soon"))}
                >
                  {p.has("deadline", "soon") ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Clock3 aria-hidden="true" />
                  )}
                  ≤ 7 hari
                </button>
              </>
            )}
            {!publicSite &&
              !collection &&
              quickFields.map((field) => (
                <button
                  key={field}
                  type="button"
                  aria-pressed={p.has("field", field)}
                  onClick={() => params(flip(p, "field", field))}
                >
                  {p.has("field", field) && <Check aria-hidden="true" />}
                  {field}
                </button>
              ))}
            {filters
              .filter(
                (f) =>
                  f.k !== "mode" &&
                  (publicSite ||
                    collection ||
                    (f.k !== "field" &&
                      !(f.k === "payType" && f.v === "paid") &&
                      !(f.k === "deadline" && f.v === "soon"))),
              )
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
            {!!(filters.length || q || group) && (
              <button type="button" className="reset" onClick={() => params(new URLSearchParams())}>
                Reset semua
              </button>
            )}
          </div>
          {!publicSite && !collection && (
            <aside className="catalogRelay" aria-label="Magangkuy Relay">
              <div>
                <strong>Target durasi magangmu sudah jelas?</strong>
                <p>
                  Cek selisih durasi dan siapkan pertanyaan untuk perekrut dengan lowongan contoh.
                </p>
              </div>
              <a href="/relay">
                Buka Relay <ArrowRight aria-hidden="true" />
              </a>
            </aside>
          )}
          <div className="heading">
            <h2 aria-live="polite">
              {status === "ready"
                ? `${remote ? page.total : results.length} lowongan`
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
          {live && !publicSite ? (
            <div className="catalogSource">
              <span>Katalog mitra · WIB</span>
              <button
                type="button"
                disabled={status === "loading"}
                onClick={() => retry((n) => n + 1)}
              >
                Perbarui katalog
              </button>
            </div>
          ) : (
            !publicSite &&
            status === "ready" && (
              <p className="demo">Data contoh · Simulasi {date(exampleDate)} WIB</p>
            )
          )}
          {status === "loading" ? (
            <div className="grid" aria-busy="true">
              {loadingSlots.map((slot) => (
                <div className="sk" aria-hidden="true" key={slot} />
              ))}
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
                  const entry = entries.get(j.id);
                  return (
                    <article key={j.id} className="jobCard">
                      {!publicSite && (
                        <JobCover
                          src={j.coverImage}
                          field={j.field}
                          company={j.company}
                          size="card"
                        />
                      )}
                      <div className="cardBody">
                        <div className="identity">
                          {publicSite ? (
                            <span className="orgMark" data-org={j.company} aria-hidden="true">
                              {j.company
                                .split(" ")
                                .map((w) => w[0])
                                .join("")
                                .slice(0, 2)}
                            </span>
                          ) : (
                            <Logo j={j} />
                          )}
                          <div>
                            <h3>
                              <a
                                ref={(link) => {
                                  if (link && focusAfterLoad.current === j.id) {
                                    focusAfterLoad.current = undefined;
                                    link.focus();
                                  }
                                }}
                                href={href}
                                onClick={(e) => {
                                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                                  e.preventDefault();
                                  go(href + (live && !collection ? url.search : ""), false, true);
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
                            <MapPin aria-hidden="true" />
                            {j.city}
                          </span>
                          <span className="metaSep" aria-hidden="true">
                            ·
                          </span>
                          {(!publicSite || j.durationWeeks) && (
                            <>
                              {" "}
                              <span>
                                <Clock3 aria-hidden="true" />
                                {j.durationWeeks ? `${j.durationWeeks} minggu` : "Durasi terbuka"}
                              </span>
                              <span className="metaSep" aria-hidden="true">
                                ·
                              </span>
                            </>
                          )}{" "}
                          <span className="metaMode">{j.mode}</span>
                        </div>
                        {(!publicSite || j.live?.payType !== "unknown") && (
                          <div className="pay amount">
                            <Wallet aria-hidden="true" />
                            {money(j)}
                          </div>
                        )}
                        <div className="tags">{j.skills.join(" · ")}</div>
                        <div className="bottom">
                          {publicSite && !j.deadline ? (
                            <span className="posted">Terbit {date(j.published)}</span>
                          ) : (
                            <Due j={j} />
                          )}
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
                        {entry && (
                          <button
                            className="resumeJob"
                            type="button"
                            onClick={() => go(`/lamaran/${j.id}`)}
                          >
                            {entry.archived ? "Arsip" : stages[current(entry)]} · Lihat lamaran{" "}
                            <ArrowRight />
                          </button>
                        )}
                        {collection &&
                          center.list.some(
                            (t) => t.key === `job:${j.id}` && allowed(t, "apply", Date.now()),
                          ) && (
                            <button
                              type="button"
                              onClick={() => go(`/notifikasi?buat=job:${j.id}`)}
                            >
                              <BellPlus />
                              Atur pengingat
                            </button>
                          )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {remote && (page.nextCursor || moreError) && (
                <div className="pageLoading">
                  <span role="status">
                    {moreError
                      ? "Halaman berikutnya gagal dimuat."
                      : `${results.length} dari ${page.total} lowongan`}
                  </span>
                  <button className="primary" type="button" disabled={pending} onClick={more}>
                    {pending ? "Memuat…" : moreError ? "Coba lagi" : "Muat lebih banyak"}
                  </button>
                  {moreError && (
                    <button type="button" onClick={() => retry(attempt + 1)}>
                      Mulai dari awal
                    </button>
                  )}
                </div>
              )}
              {empty && (
                <div className="empty">
                  <p>{empty.message}</p>
                  <button type="button" onClick={empty.action}>
                    {empty.label}
                    <ArrowRight />
                  </button>
                </div>
              )}
            </>
          )}
          {publicSite && live && (
            <div className="catalogSource">
              <span>Sumber lowongan · SmartRecruiters</span>
              <button
                type="button"
                disabled={status === "loading"}
                onClick={() => retry((n) => n + 1)}
              >
                Perbarui katalog
              </button>
            </div>
          )}
          <footer>
            {publicSite && (
              <p>
                <a href="https://keenable.ai/" target="_blank" rel="noreferrer">
                  Powered by Keenable
                </a>
              </p>
            )}
            Magangkuy ·{" "}
            {identity() ? "Penyimpanan akun pribadi" : "Pilihan tersimpan di tab ini saja."}
            {!publicSite && (
              <div className="roleLinks">
                <a href="/panduan">Panduan mahasiswa</a>
                <a href="/ruang-kerja">Status akun</a>
                {import.meta.env.MODE !== "demo" && (
                  <>
                    <a href="/portal">Portal akun</a>
                    <a href="/pengumuman">Pengumuman kampus</a>
                    <a href="/publikasi">Penerbitan kampus</a>
                  </>
                )}
              </div>
            )}
            {import.meta.env.MODE === "demo" && (
              <div className="roleLinks">
                <a href="/mitra">Portal mitra</a>
                <a href="/kampus">Portal kampus</a>
                <a href="/simulasi-internal">Simulasi perekrutan</a>
              </div>
            )}
          </footer>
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
      {!docs && !alerts && !home && !tracking && !workspace && !guide && compared.length > 0 && (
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
            options={remote ? page.facets : undefined}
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
              {live &&
                import.meta.env.MODE === "demo" &&
                import.meta.env.VITE_CLERK_PUBLISHABLE_KEY && (
                  <a
                    className="workspaceGuide"
                    href={`https://magangkuy-accounts.mlar.workers.dev/ruang-kerja?lowongan=${encodeURIComponent(detail.id)}`}
                  >
                    Kelola simpanan akun
                  </a>
                )}
              {!publicSite &&
                live &&
                import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED === "true" && (
                  <a
                    className="workspaceGuide"
                    href={`/ruang-kerja?lowongan=${encodeURIComponent(detail.id)}`}
                  >
                    {import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true" &&
                    detail.live?.channel === "internal"
                      ? "Tinjau lamaran internal"
                      : "Kelola simpanan akun"}
                  </a>
                )}
              <div className="tabActionsNote">
                <p id="tab-bookmark">
                  <strong>Simpan</strong> menandai lowongan{" "}
                  {identity() ? "di akunmu." : "di tab ini."}{" "}
                  {publicSite
                    ? identity()
                      ? ""
                      : "Ekspor catatan lamaran sebelum menutup tab."
                    : "Simpanan tidak masuk ke akun."}
                </p>
                <p id="tab-tracker">
                  {identity()
                    ? "Catatan pribadi tidak dikirim ke perusahaan."
                    : "Catatan lamaran di tab ini tidak dikirim ke perusahaan."}
                </p>
              </div>
              {saveError && <p role="alert">{saveError}</p>}
              <div className="actions">
                <button type="button" onClick={close}>
                  Kembali
                </button>
                <button
                  type="button"
                  className="primary"
                  aria-describedby="tab-tracker"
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
                  {entries.has(detail.id)
                    ? "Lihat lamaran"
                    : detail.live?.channel === "internal" && !detail.live.expired
                      ? "Siapkan lamaran"
                      : "Catat lamaran"}
                </button>
                <Save
                  j={detail}
                  describedBy="tab-bookmark"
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
const report = publicSite
  ? undefined
  : monitor({
      SENTRY_DSN: import.meta.env.VITE_SENTRY_DSN,
      SENTRY_RELEASE: import.meta.env.VITE_SENTRY_RELEASE,
      SENTRY_ENVIRONMENT: import.meta.env.VITE_SENTRY_ENVIRONMENT,
      SENTRY_SAMPLE_RATE: import.meta.env.VITE_SENTRY_SAMPLE_RATE,
    });
const sendUiEvent =
  import.meta.env.MODE === "demo" && import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
    ? (kind: "ui_exception" | "ui_rejection") =>
        fetch(`/api/v1/events/${kind}`, {
          method: "POST",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          keepalive: true,
        }).catch(() => undefined)
    : report;
if (sendUiEvent) {
  let remaining = 3;
  window.addEventListener("error", () => {
    if (remaining-- > 0) void sendUiEvent("ui_exception");
  });
  window.addEventListener("unhandledrejection", () => {
    if (remaining-- > 0) void sendUiEvent("ui_rejection");
  });
}
if (import.meta.env.MODE === "demo" && !["/relay", "/relay/"].includes(location.pathname)) {
  const banner = document.createElement("aside");
  banner.className = "demoBanner";
  banner.textContent = "Demo akademik · Gunakan data fiktif. ";
  const presentation = document.createElement("a");
  presentation.href = "/presentasi.html";
  presentation.textContent = "Panduan presentasi";
  banner.append(presentation);
  document.body.prepend(banner);
}
async function mount() {
  if (publicSite) {
    document.body.classList.add("publicSite");
    await initialize();
  }
  const root = document.getElementById("root");
  if (root) {
    if (publicSite && import.meta.env.VITE_CLERK_PILOT === "yes") {
      const bar = document.createElement("div");
      bar.className = "pilotBar";
      bar.append("Uji coba · Gunakan data fiktif. ");
      const anchor = document.createElement("a");
      anchor.href = location.pathname === "/surat" ? "/jelajah" : "/surat";
      anchor.textContent = location.pathname === "/surat" ? "Katalog" : "Simulasi email";
      bar.append(anchor);
      document.body.prepend(bar);
      if (location.pathname === "/surat") {
        const { default: Inbox } = await import("./pilot-inbox");
        createRoot(root).render(<Inbox />);
        return;
      }
    }
    if (publicSite && location.pathname === "/masuk-clerk") {
      const { default: ClerkAccess } = await import("./clerk-public");
      createRoot(root).render(<ClerkAccess />);
      return;
    }
    const application = publicSite ? (
      <App />
    ) : import.meta.env.MODE === "account" &&
      !["/portal", "/publikasi", "/pengumuman"].includes(location.pathname) &&
      !/^\/akun\/(?:mitra(?:\/[a-f0-9-]{36})?|kampus\/[a-f0-9-]{36})$/.test(location.pathname) ? (
      <App />
    ) : location.pathname === "/masuk" && !import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ? (
      <Suspense
        fallback={
          <p className="wrap" role="status">
            Memuat halaman masuk…
          </p>
        }
      >
        <LoginPage />
      </Suspense>
    ) : ["/relay", "/relay/"].includes(location.pathname) ? (
      <Suspense fallback={<p role="status">Memuat Relay…</p>}>
        <Relay />
      </Suspense>
    ) : location.pathname === "/portal" ? (
      <Suspense fallback={<p role="status">Memuat portal akun…</p>}>
        <RolePortal />
      </Suspense>
    ) : ["/publikasi", "/pengumuman"].includes(location.pathname) ? (
      <Suspense fallback={<p role="status">Memuat publikasi…</p>}>
        {location.pathname === "/publikasi" ? <Publishing /> : <Announcements />}
      </Suspense>
    ) : location.pathname.startsWith("/akun/") ? (
      <Suspense fallback={<p role="status">Memuat ruang akun…</p>}>
        <Account />
      </Suspense>
    ) : ["/kampus", "/mitra", "/simulasi-internal"].includes(location.pathname) ? (
      <Suspense fallback={<p role="status">Memuat ruang simulasi…</p>}>
        {location.pathname === "/kampus" ? (
          <Campus />
        ) : (
          <Partner student={location.pathname === "/simulasi-internal"} />
        )}
      </Suspense>
    ) : (
      <App />
    );
    createRoot(root).render(
      !publicSite &&
        import.meta.env.VITE_CLERK_PUBLISHABLE_KEY &&
        (import.meta.env.MODE !== "demo" || location.pathname === "/masuk") ? (
        <Suspense
          fallback={
            <p className="wrap" role="status">
              Memuat Magangkuy…
            </p>
          }
        >
          <Auth>{application}</Auth>
        </Suspense>
      ) : (
        application
      ),
    );
  }
}
void mount();
