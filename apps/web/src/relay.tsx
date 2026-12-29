import { days, exampleDate, type Job } from "@mk/contracts/catalog";
import { useEffect, useRef, useState } from "react";
import { readEntries, temporary, track } from "./tab-store";
import "./relay.css";
import { Fit, matchesRole } from "./relay-fit";

const catalogPath = import.meta.env.MODE === "demo" ? "/api/v1/relay/listings" : "/api/v1/listings";
const english: Record<string, string> = {
  Teknologi: "Technology",
  Desain: "Design",
  Pemasaran: "Marketing",
  Produk: "Product",
  Keuangan: "Finance",
  Operasional: "Operations",
  "Frontend Developer": "Include a React project that we can review.",
  "Product Designer": "Attach one case study explaining your design decisions.",
  "Data Analyst": "Write SQL queries with JOIN and explain the results.",
  "Backend Developer": "Know the basics of HTTP and relational databases.",
  "Social Media Specialist": "Bring two original content samples.",
  "Mobile Developer": "Have experience building a simple Flutter app.",
  "Data Engineer": "Be comfortable processing CSV files in Python.",
  "Graphic Designer": "Submit three examples of illustration or layout work.",
  "Digital Marketing": "Read traffic reports and summarize the findings.",
  "Product Manager Intern": "Show an interest in user research and cross-team communication.",
  "Cloud Infrastructure Intern": "Understand Linux, Git and networking basics.",
  "Business Intelligence Intern": "Work with large tables and prepare visual summaries.",
  "Finance & Accounting Intern": "Pay close attention to numbers and understand basic accounting.",
  "People Operations Intern": "Keep records organized and communicate warmly with candidates.",
  "Motion Graphic Designer": "Include a showreel link or two short animation samples.",
  "QA Engineer": "Know JavaScript and the basics of application testing.",
};

function valid(job: Job) {
  return Boolean(
    job &&
      typeof job.id === "string" &&
      /^[a-f0-9-]{36}$/i.test(job.id) &&
      !job.live &&
      Array.isArray(job.skills) &&
      job.skills.length > 0 &&
      job.skills.length <= 30 &&
      job.skills.every((s) => typeof s === "string" && s.trim().length > 0 && s.length <= 100) &&
      [job.title, job.company, job.mode, job.city, job.requirement, job.field].every(
        (value) => typeof value === "string" && value.length < 2000,
      ) &&
      Number.isInteger(job.logo) &&
      typeof job.pay === "number" &&
      job.pay > 0 &&
      (job.durationWeeks === null ||
        (Number.isSafeInteger(job.durationWeeks) && job.durationWeeks > 0)) &&
      (job.deadline === null || typeof job.deadline === "string"),
  );
}
function Assistant({ en }: { en: boolean }) {
  const [calls, setCalls] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    function onTrace(event: Event) {
      if (!(event instanceof CustomEvent)) return;
      const { kind, phase, network, status, agent } = event.detail;
      if (kind === "run" && phase === "start") setCalls({});
      const name = kind === "remote_call" ? network : kind === "agent" ? agent : null;
      if (!["planning_12", "planning_16", "employer_evidence", "evidence_review"].includes(name))
        return;
      if (phase === "start" || phase === "end") {
        setCalls((prev) => ({
          ...prev,
          [name]: phase === "start" ? "running" : status === "ok" ? "ok" : "error",
        }));
      }
    }
    import(/* @vite-ignore */ new URL("/relay-runtime/index.js", location.origin).href)
      .then(({ boot }) =>
        boot("#agent-app", {
          originUrl: `${location.origin}/`,
          sandboxWorkerUrl: `${location.origin}/relay-runtime/sandbox-worker.js`,
        }),
      )
      .then(({ trace }) => {
        trace.addEventListener("event", onTrace, { signal: controller.signal });
        document.querySelector("#ns-input")?.setAttribute("aria-label", "Relay");
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);
  return (
    <section className="relayCard relayAssistant">
      <details open>
        <summary>✳ {en ? "Relay assistant · optional" : "Asisten Relay · opsional"}</summary>
        <p className="relayNote">
          {en
            ? "AI can send your question and a role summary to your provider and incur costs. Use sample data only; no applications are submitted."
            : "Asisten AI dapat mengirim pertanyaan dan ringkasan posisi ke penyedia pilihanmu serta menimbulkan biaya. Gunakan data contoh saja; asisten tidak mengirim lamaran."}
        </p>
        {failed && (
          <p role="status" className="relayError">
            {en
              ? "Assistant unavailable; manual comparison still works."
              : "Asisten tidak tersedia; perbandingan manual tetap berfungsi."}
          </p>
        )}
        {!failed && (
          <section
            className="relayRun"
            aria-live="polite"
            aria-label={en ? "Last agent run" : "Aktivitas agen terakhir"}
          >
            <strong>{en ? "Last agent run" : "Aktivitas agen terakhir"}</strong>
            <ul>
              {Object.entries({
                planning_12: en ? "12 weeks" : "12 minggu",
                planning_16: en ? "16 weeks" : "16 minggu",
                employer_evidence: en ? "Employer evidence" : "Bukti perusahaan",
                evidence_review: en ? "Evidence review" : "Tinjauan bukti",
              }).map(([key, label]) => {
                const state = calls[key];
                const text =
                  state === "ok"
                    ? en
                      ? "replied"
                      : "menjawab"
                    : state === "running"
                      ? en
                        ? "working"
                        : "memproses"
                      : state === "error"
                        ? en
                          ? "failed"
                          : "gagal"
                        : en
                          ? "not called"
                          : "belum dipanggil";
                return (
                  <li key={key} data-state={state}>
                    {label}: {text}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <div id="agent-app">
          <div data-ns-slot="header" />
          <div data-ns-slot="agents" />
          <details>
            <summary>{en ? "AI model settings" : "Pengaturan model AI"}</summary>
            <div data-ns-slot="settings" />
          </details>
          <div data-ns-slot="chat" />
        </div>
      </details>
    </section>
  );
}
const targets = [12, 16, 20, 24];

function ComparisonLink({ id, minimum, en }: { id: string; minimum: number; en: boolean }) {
  const url = new URL("/relay", location.origin);
  url.searchParams.set("job", id);
  url.searchParams.set("weeks", String(minimum));
  if (en) url.searchParams.set("lang", "en");
  const [result, setResult] = useState<"copied" | "manual" | null>(null);
  return (
    <details className="relayShare">
      <summary>{en ? "Share comparison" : "Bagikan perbandingan"}</summary>
      <p>
        {en
          ? "Only the sample role, target duration and language are shared. Your search and checklist stay private."
          : "Tautan hanya memuat posisi contoh, target durasi, dan bahasa. Pencarian dan daftar persiapan tetap pribadi."}
      </p>
      <label>
        {en ? "Comparison link" : "Tautan perbandingan"}
        <input readOnly value={url.href} onFocus={(event) => event.currentTarget.select()} />
      </label>
      <button
        type="button"
        className="relaySecondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            setResult("copied");
          } catch {
            setResult("manual");
          }
        }}
      >
        {en ? "Copy link" : "Salin tautan"}
      </button>
      <span aria-live="polite">
        {result === "copied"
          ? en
            ? "Link copied."
            : "Tautan disalin."
          : result === "manual"
            ? en
              ? "Select the link and copy it manually."
              : "Pilih tautan dan salin secara manual."
            : null}
      </span>
    </details>
  );
}
function Position({ job, minimum, en }: { job: Job; minimum: number; en: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(() => readEntries().some((entry) => entry.id === job.id));
  const [error, setError] = useState(false);
  const gap = job.durationWeeks === null ? null : minimum - job.durationWeeks;
  return (
    <section className="relayCard relayComparison">
      <div className="relayCompany">
        <span className="relayLogo" aria-hidden="true">
          {job.company[0]}
        </span>
        <div>
          <span className="relayEyebrow">
            {job.company} · {job.city} · {job.mode}
          </span>
          <h2>{job.title}</h2>
        </div>
      </div>
      <div className="relayEvidenceHead">
        <div>
          <span className="relayEyebrow">{en ? "Your personal target" : "Target pribadimu"}</span>
          <h3>
            {en
              ? "Compare public evidence with your chosen target"
              : "Bandingkan bukti publik dengan target pilihanmu"}
          </h3>
        </div>
        <span className="relayTargetChip">
          {minimum} {en ? "weeks" : "minggu"}
        </span>
      </div>
      <div className="relayFacts">
        <div className="relayFact">
          <span>{en ? "Sample compensation" : "Kompensasi contoh"}</span>
          <strong>
            Rp {job.pay?.toLocaleString(en ? "en-US" : "id-ID")}{" "}
            <small>{en ? "/ month" : "/ bulan"}</small>
          </strong>
        </div>
        <div className="relayFact">
          <span>{en ? "Listed duration" : "Durasi lowongan"}</span>
          <strong>
            {job.durationWeeks === null
              ? en
                ? "Not listed"
                : "Tidak dicantumkan"
              : `${job.durationWeeks} ${weekUnit(job.durationWeeks, en)}`}
          </strong>
        </div>
        <div className="relayFact">
          <span>{en ? "Deadline" : "Batas pendaftaran"}</span>
          <strong>
            {job.deadline
              ? new Date(`${job.deadline}T12:00:00Z`).toLocaleDateString(en ? "en-US" : "id-ID", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                })
              : en
                ? "Not listed"
                : "Tidak dicantumkan"}
          </strong>
        </div>
      </div>
      <div
        className={`relayResult ${gap !== null && gap > 0 ? "relayResult--short" : ""}`}
        aria-live="polite"
      >
        <span className="relayEyebrow">{en ? "Your target" : "Target pribadimu"}</span>
        <strong>
          <span className="relayResultText">
            {gap === null
              ? en
                ? "Duration not listed"
                : "Durasi tidak dicantumkan"
              : gap > 0
                ? en
                  ? `Short by ${gap} ${weekUnit(gap, en)}`
                  : `Kurang ${gap} minggu`
                : en
                  ? "Duration meets your target"
                  : "Durasi memenuhi targetmu"}
          </span>
        </strong>
        <p>
          {job.durationWeeks ?? "?"} / {minimum} {en ? "weeks" : "minggu"}
        </p>
        <progress
          value={Math.min(job.durationWeeks ?? 0, minimum)}
          max={minimum}
          aria-label={en ? "Duration against personal target" : "Durasi terhadap target pribadi"}
        />
      </div>
      <div className="relayVerify">
        <span className="relayVerifyIcon" aria-hidden="true">
          ?
        </span>
        <div>
          <strong>
            {en ? "Industry supervision unconfirmed" : "Pembimbing belum dikonfirmasi"}
          </strong>
          <p>
            {en
              ? "Ask the employer directly about placement length and supervision."
              : "Tanyakan langsung kepada perusahaan tentang durasi dan pembimbing."}
          </p>
        </div>
      </div>
      <div className="relayRequirement">
        <strong>{en ? "Role requirements" : "Persyaratan posisi"}</strong>
        <p>{en ? (english[job.title] ?? job.requirement) : job.requirement}</p>
      </div>
      <ComparisonLink key={String(en)} id={job.id} minimum={minimum} en={en} />
      <div className="relayCardActions">
        <a
          className="relaySource"
          href={`${catalogPath}/${job.id}`}
          target="_blank"
          rel="noreferrer"
        >
          {en ? "View listing source" : "Lihat sumber lowongan"} ↗
        </a>
        {saved ? (
          <p role="status">
            <strong>✓ {en ? "Preparation recorded." : "Persiapan tercatat."}</strong>
            <br />
            <span>
              {temporary() ? (en ? "Kept in page memory only." : "Hanya di memori halaman.") : ""}
            </span>{" "}
            {!temporary() && (
              <a href={`/lamaran/${job.id}`}>
                {en ? "Open application note" : "Buka catatan lamaran"}
              </a>
            )}
          </p>
        ) : confirm ? (
          <div className="relayConfirm">
            <p>
              {en
                ? "Record as Preparing? Nothing will be sent to the employer."
                : "Catat sebagai Persiapan? Tidak ada yang dikirim ke perusahaan."}
            </p>
            <div>
              <button
                type="button"
                className="relayPrimary"
                onClick={() => {
                  try {
                    track(job);
                    setSaved(true);
                  } catch {
                    setError(true);
                  }
                }}
              >
                {en ? "Yes, track in this tab" : "Ya, catat di tab ini"}
              </button>
              <button type="button" className="relaySecondary" onClick={() => setConfirm(false)}>
                {en ? "Cancel" : "Batal"}
              </button>
            </div>
            {error && (
              <p role="alert" className="relayError">
                {en
                  ? "Could not save. Check tab storage."
                  : "Tidak dapat menyimpan. Periksa penyimpanan tab."}
              </p>
            )}
          </div>
        ) : (
          <button type="button" className="relayPrimary" onClick={() => setConfirm(true)}>
            {en ? "Track preparation" : "Catat persiapan"} →
          </button>
        )}
      </div>
    </section>
  );
}
function weekUnit(count: number | null, en: boolean) {
  if (!en) return "minggu";
  return count === 1 ? "week" : "weeks";
}

function targetLabel(item: Job, minimum: number, en: boolean) {
  if (item.durationWeeks === null) return en ? "Duration unknown" : "Durasi belum diketahui";
  const gap = minimum - item.durationWeeks;
  if (gap <= 0) return en ? "Meets target" : "Memenuhi target";
  return en ? `${gap} ${weekUnit(gap, en)} short` : `Kurang ${gap} minggu dari target`;
}

function Pair({
  job,
  catalog,
  en,
  minimum,
}: {
  job: Job | undefined;
  catalog: Job[];
  en: boolean;
  minimum: number;
}) {
  const [pin, setPin] = useState<string | null>(null);
  const pinned = catalog.find((item) => item.id === pin);
  if (!job) return null;
  const pair = pinned && pinned.id !== job.id ? [pinned, job] : null;
  const unit = en ? "weeks" : "minggu";
  const locale = en ? "en-US" : "id-ID";
  const missing = en ? "Not listed" : "Tidak dicantumkan";
  return (
    <div className="relayPair">
      <div className="relayPairBar">
        <span aria-live="polite">
          {pinned ? (
            <>
              <strong>
                {en ? "Pinned" : "Disematkan"}: {pinned.title}
              </strong>{" "}
              ·{" "}
              {pair
                ? en
                  ? "Only the current role is shared."
                  : "Hanya posisi aktif yang dibagikan."
                : en
                  ? "Choose another role or search again."
                  : "Pilih posisi lain atau cari lagi."}
            </>
          ) : (
            job.title
          )}
        </span>
        <button
          className="relaySecondary"
          type="button"
          onClick={() => setPin(pinned ? null : job.id)}
        >
          {pinned
            ? en
              ? "Unpin"
              : "Lepas sematan"
            : en
              ? "Pin for comparison"
              : "Sematkan untuk dibandingkan"}
        </button>
      </div>
      {pair && (
        <table>
          <caption>{en ? "Compare two roles" : "Bandingkan dua posisi"}</caption>
          <thead>
            <tr>
              <th scope="col">{en ? "Role" : "Posisi"}</th>
              {pair.map((item) => (
                <th scope="col" key={item.id}>
                  {item.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{en ? "Duration" : "Durasi"}</th>
              {pair.map((item) => (
                <td key={item.id}>
                  {item.durationWeeks === null
                    ? missing
                    : `${item.durationWeeks} ${weekUnit(item.durationWeeks, en)}`}
                </td>
              ))}
            </tr>
            <tr className="relayPairTarget">
              <th scope="row">
                Target: {minimum} {unit}
              </th>
              {pair.map((item) => (
                <td key={item.id}>{targetLabel(item, minimum, en)}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">{en ? "Pay/month" : "Gaji/bulan"}</th>
              {pair.map((item) => (
                <td key={item.id}>Rp {item.pay?.toLocaleString(locale)}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">{en ? "Location" : "Lokasi"}</th>
              {pair.map((item) => (
                <td key={item.id}>
                  {item.city} · {item.mode}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{en ? "Deadline" : "Tenggat"}</th>
              {pair.map((item) => (
                <td key={item.id}>
                  {item.deadline
                    ? new Date(`${item.deadline}T12:00:00Z`).toLocaleDateString(locale, {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      })
                    : missing}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}
export default function Relay() {
  const params = new URLSearchParams(location.search);
  const [en, setEn] = useState(() => params.get("lang") === "en");
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [id, setId] = useState(
    () => new URLSearchParams(location.search).get("job") ?? "a0000000-0000-4000-8000-000000000002",
  );
  const [minimum, setMinimum] = useState(
    () => targets.find((weeks) => String(weeks) === params.get("weeks")) ?? 12,
  );
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [onlyFits, setOnlyFits] = useState(false);
  const [mode, setMode] = useState("");
  const [field, setField] = useState("");
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "id";
    document.title = "Relay · Magangkuy";
  }, [en]);
  const [attempt, retry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry the same endpoint on demand
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${catalogPath}?payType=paid&limit=50`, {
      signal: controller.signal,
      credentials: "omit",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (
          data.persistent !== false ||
          data.asOf !== exampleDate ||
          !Array.isArray(data.items) ||
          !data.items.every(valid)
        )
          throw Error();
        setJobs(data.items.filter((job: Job) => (days(job) ?? 0) >= 0));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const available = jobs ?? [];
  const matches = available.filter(
    (job) =>
      (!mode || job.mode === mode) &&
      (!field || job.field === field) &&
      matchesRole(job, query, `${english[job.title] ?? ""} ${english[job.field] ?? ""}`),
  );
  const fitting = matches.filter(
    (item) => item.durationWeeks !== null && item.durationWeeks >= minimum,
  );
  const options = onlyFits ? fitting : matches;
  const job = options.find((item) => item.id === id) ?? options[0];
  const modes = [...new Set(available.map((item) => item.mode))].sort();
  const fields = [
    ...new Set(available.map((item) => item.field).filter(Boolean)),
  ].sort() as string[];
  const toggleLanguage = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const next = !en;
    setEn(next);
    const url = new URL(location.href);
    if (next) url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    history.replaceState({}, "", url);
  };
  const title = en ? "Find an internship that fits." : "Magang mana yang cocok?";
  return (
    <main className="relay">
      <nav className="relayTopbar">
        <a className="relayBack" href="/jelajah">
          ← Magangkuy
        </a>
        <a
          className="relayLanguage"
          href={en ? "/relay" : "/relay?lang=en"}
          onClick={toggleLanguage}
        >
          文 {en ? "Bahasa Indonesia" : "English"}
        </a>
      </nav>
      <header className="relayHero">
        <div className="relayHeroCopy">
          <span className="relayBadge">
            <span className="relayPulse" />
            {en ? "RELAY · SAMPLE SPACE" : "RELAY · RUANG COBA"}
          </span>
          <h1>{title}</h1>
          <small>
            {en ? "Simulation date: 21 December 2026" : "Tanggal simulasi: 21 Desember 2026"}
          </small>
          <p className="relayLead">
            {en
              ? "Discover paid roles that line up with your personal goals."
              : "Temukan posisi berbayar yang sejalan dengan target pribadimu."}
          </p>
          <p className="relayDisclosure">
            {en
              ? "Compare your target with sample data—not academic decisions or verified campus policies."
              : "Bandingkan target pribadimu dengan data contoh—bukan keputusan akademik atau aturan kampus."}
          </p>
        </div>
        <div className="relayHeroMark" aria-hidden="true">
          <span>R</span>
          <i />
          <i />
          <i />
        </div>
      </header>
      <div className="relayWorkspace">
        <aside className="relayCard relayFilters">
          <span className="relayEyebrow">01 / {en ? "YOUR CRITERIA" : "KRITERIA PILIHANMU"}</span>
          <h2>{en ? "Your personal target" : "Target pribadimu"}</h2>
          <p className="relayNote">
            {en
              ? "Set your own goal—not a campus requirement."
              : "Pilih targetmu sendiri—bukan aturan kampus."}
          </p>
          <label className="relayControlLabel">
            {en ? "Minimum duration" : "Durasi minimum"}
            <select
              aria-label={en ? "Minimum duration" : "Batas minimum"}
              value={minimum}
              onChange={(event) => setMinimum(Number(event.target.value))}
            >
              {targets.map((weeks) => (
                <option key={weeks} value={weeks}>
                  {weeks} {en ? "weeks" : "minggu"}
                </option>
              ))}
            </select>
          </label>
          <label className="relayControlLabel">
            {en ? "Search internships" : "Cari posisi"}
            <input
              ref={searchInput}
              type="search"
              aria-label={en ? "Search internships" : "Cari posisi contoh"}
              maxLength={160}
              placeholder={
                en ? "Try: remote internship with SQL" : "Coba: magang remote untuk Figma"
              }
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="relayControlLabel">
            {en ? "Work style" : "Pola kerja"}
            <select
              aria-label={en ? "Work style" : "Pola kerja"}
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              <option value="">{en ? "Any work style" : "Semua pola"}</option>
              {modes.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="relayControlLabel">
            {en ? "Field" : "Bidang"}
            <select
              aria-label={en ? "Field" : "Bidang"}
              value={field}
              onChange={(event) => setField(event.target.value)}
            >
              <option value="">{en ? "All fields" : "Semua bidang"}</option>
              {fields.map((value) => (
                <option key={value} value={value}>
                  {en ? (english[value] ?? value) : value}
                </option>
              ))}
            </select>
          </label>
          {jobs && (
            <div className="relayTargetFilter">
              <label>
                <input
                  type="checkbox"
                  checked={onlyFits}
                  onChange={(event) => setOnlyFits(event.target.checked)}
                />
                {en ? "Only roles meeting my target" : "Hanya durasi yang memenuhi target"}
              </label>
              <div aria-live="polite">
                {en
                  ? `${fitting.length} of ${matches.length} roles last at least ${minimum} weeks`
                  : `${fitting.length} dari ${matches.length} posisi berdurasi minimal ${minimum} minggu`}
              </div>
              {(query || field || mode || onlyFits) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setField("");
                    setMode("");
                    setOnlyFits(false);
                    searchInput.current?.focus();
                  }}
                >
                  {en ? "Reset filters" : "Atur ulang filter"}
                </button>
              )}
            </div>
          )}
          <div className="relayPaidNote">
            <span aria-hidden="true">✓</span>
            {en ? "Paid sample roles only." : "Hanya posisi contoh dengan kompensasi."}
          </div>
          <div className="relayListHeading">
            <h3>{en ? "Sample internships" : "Posisi contoh"}</h3>
            {jobs && <span className="relayCount">{options.length}</span>}
          </div>
          {failed ? (
            <div className="relayEmpty" role="alert">
              <p>
                {en
                  ? "The sample catalog is unavailable right now."
                  : "Katalog contoh sedang tidak tersedia."}
              </p>
              <button
                type="button"
                className="relaySecondary"
                onClick={() => {
                  setFailed(false);
                  retry((n) => n + 1);
                }}
              >
                {en ? "Retry" : "Coba lagi"} ↻
              </button>
            </div>
          ) : !jobs ? (
            <p role="status" className="relayLoading">
              <span className="relaySpinner" />
              {en ? "Loading sample roles…" : "Memuat katalog contoh…"}
            </p>
          ) : options.length === 0 ? (
            <p role="status" className="relayEmpty">
              {en
                ? "No roles match these filters. Broaden your search to explore."
                : "Tidak ada posisi yang cocok. Ubah pencarian atau filter."}
            </p>
          ) : (
            <ul
              className="relayOptionList"
              aria-label={en ? "Select a role" : "Pilih posisi contoh"}
            >
              {options.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="relayOption"
                    aria-pressed={job?.id === item.id}
                    onClick={() => setId(item.id)}
                  >
                    <span className="relayOptionLogo" aria-hidden="true">
                      {item.company[0]}
                    </span>
                    <span className="relayOptionCopy">
                      <strong>{item.title}</strong>
                      <small>
                        {item.company} · {item.city}
                      </small>
                      <span
                        className="relayMatch"
                        data-fit={item.durationWeeks !== null && item.durationWeeks >= minimum}
                      >
                        {targetLabel(item, minimum, en)}
                      </span>
                    </span>
                    <span className="relayOptionWeeks">
                      {item.durationWeeks ?? "?"}
                      <small>{weekUnit(item.durationWeeks, en)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <div className="relayDetailColumn">
          <Pair job={job} catalog={available} minimum={minimum} en={en} />
          {job && jobs && (
            <Position key={`${job.id}:${minimum}`} job={job} minimum={minimum} en={en} />
          )}
          <Fit job={job} minimum={minimum} en={en} />
          <div className="relayFootnote">
            <span aria-hidden="true">i</span>
            {en
              ? "Sample roles are not endorsements. Verify requirements with your institution and the employer."
              : "Posisi contoh bukan rekomendasi. Verifikasi persyaratan dengan kampus dan perusahaan."}
          </div>
        </div>
      </div>
      {job && (
        <span hidden id="relay-evidence">
          {JSON.stringify({
            simulationDate: exampleDate,
            selectedId: job.id,
            selectedWeeks: job.durationWeeks,
            minimumWeeks: minimum,
            selected: job.title,
            supervision: "unknown",
            paidOptions: options
              .filter((item) => typeof item.pay === "number" && item.pay > 0)
              .map(({ id: roleId, title: roleTitle, company, mode, durationWeeks }) => ({
                id: roleId,
                title: roleTitle,
                company,
                mode,
                durationWeeks,
              })),
          })}
        </span>
      )}
      <Assistant en={en} />
      <footer>
        <a href="/agent-manifest.json">Agent manifest</a> ·{" "}
        <a href="/relay.network.json">Network JSON</a> · <a href="/links.json">Peer links</a>
      </footer>
    </main>
  );
}
