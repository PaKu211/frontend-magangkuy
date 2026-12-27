import { days, exampleDate, type Job } from "@mk/contracts/catalog";
import { useEffect, useState } from "react";
import { readEntries, temporary, track } from "./tab-store";
import "./relay.css";

function valid(j: Job) {
  return (
    j &&
    !j.live &&
    typeof j.id === "string" &&
    /^[a-f0-9-]{36}$/i.test(j.id) &&
    [j.title, j.company, j.mode, j.city, j.requirement].every(
      (v) => typeof v === "string" && v.length < 2000,
    ) &&
    Number.isInteger(j.logo) &&
    typeof j.pay === "number" &&
    j.pay > 0 &&
    (j.durationWeeks === null || (Number.isSafeInteger(j.durationWeeks) && j.durationWeeks > 0)) &&
    (j.deadline === null || typeof j.deadline === "string")
  );
}
function Assistant() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = new URL("/relay-runtime/index.js", location.origin).href;
    import(/* @vite-ignore */ url)
      .then(({ boot }) =>
        boot("#agent-app", {
          originUrl: location.origin + "/",
          sandboxWorkerUrl: location.origin + "/relay-runtime/sandbox-worker.js",
        }),
      )
      .then(() =>
        document.querySelector("#ns-input")?.setAttribute("aria-label", "Pertanyaan untuk Relay"),
      )
      .catch(() => setFailed(true));
  }, []);
  return (
    <section className="relayCard">
      <h2>Asisten Relay</h2>
      <p>
        Opsional · Pesan dan ringkasan lowongan dapat dikirim ke penyedia AI pilihanmu dan dikenakan
        biaya. Gunakan data contoh saja. Asisten tidak bisa mengirim lamaran.
      </p>
      {failed && (
        <p role="alert">Asisten tidak tersedia. Perbandingan manual tetap bisa digunakan.</p>
      )}
      <div id="agent-app">
        <div data-ns-slot="header" />
        <div data-ns-slot="agents" />
        <details>
          <summary>AI model settings</summary>
          <div data-ns-slot="settings" />
        </details>
        <div data-ns-slot="chat" />
      </div>
    </section>
  );
}
function Position({ job, minimum }: { job: Job; minimum: number }) {
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(() => readEntries().some((e) => e.id === job.id));
  const [error, setError] = useState(false);
  const weeks = job.durationWeeks;
  const gap = weeks === null ? null : minimum - weeks;
  return (
    <section className="relayCard">
      <small>
        {job.company} · {job.city} · {job.mode}
      </small>
      <h2>{job.title}</h2>
      <p>
        Rp {job.pay?.toLocaleString("id-ID")} ·{" "}
        {weeks === null ? "Durasi tidak diketahui" : `${weeks} minggu`}
      </p>
      <div className="relayResult" aria-live="polite">
        <strong>
          {gap === null
            ? "Perlu konfirmasi durasi"
            : gap > 0
              ? `Kurang ${gap} minggu`
              : "Durasi memenuhi batas"}
        </strong>
        <p>
          {weeks ?? "?"} minggu ditawarkan · minimum {minimum} minggu pilihanmu
        </p>
        <progress
          value={Math.min(weeks ?? 0, minimum)}
          max={minimum}
          aria-label="Durasi terhadap target"
        />
      </div>
      <h3>Pembimbing belum dikonfirmasi</h3>
      <p>
        Contoh pertanyaan: “Apakah posisi {job.title} menyediakan pembimbing industri
        {weeks === null ? " dan berapa lama durasinya" : ""}?”
      </p>
      <p>
        <b>Siapkan:</b> {job.requirement}
      </p>
      <a href={`/lowongan/${job.id}`}>Lihat sumber lowongan →</a>
      {saved ? (
        <p role="status">
          Sudah tercatat.{" "}
          {temporary() ? (
            "Hanya di memori halaman."
          ) : (
            <a href={`/lamaran/${job.id}`}>Buka catatan</a>
          )}
        </p>
      ) : confirm ? (
        <div>
          <p>Catat sebagai Persiapan? Tidak ada yang dikirim ke perusahaan.</p>
          <button
            type="button"
            onClick={() => {
              try {
                track(job);
                setSaved(true);
              } catch {
                setError(true);
              }
            }}
          >
            Ya, catat di tab ini
          </button>{" "}
          <button type="button" onClick={() => setConfirm(false)}>
            Batal
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirm(true)}>
          Catat persiapan
        </button>
      )}
      {error && <p role="alert">Gagal menyimpan. Periksa penyimpanan tab.</p>}
    </section>
  );
}
export default function Relay() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [remote, setRemote] = useState(true);
  const [id, setId] = useState("");
  const [minimum, setMinimum] = useState(12);
  useEffect(() => {
    document.title = "Relay · Magangkuy";
    const ctl = new AbortController();
    fetch("/api/v1/listings?payType=paid&limit=50", { signal: ctl.signal, credentials: "omit" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (
          data.persistent !== false ||
          data.asOf !== exampleDate ||
          !Array.isArray(data.items) ||
          !data.items.every(valid)
        )
          throw Error();
        setJobs(data.items.filter((j: Job) => (days(j) ?? -1) >= 0));
      })
      .catch(() => {
        if (!ctl.signal.aborted) setFailed(true);
      });
    return () => ctl.abort();
  }, []);
  const options = jobs?.filter((j) => !remote || j.mode === "Remote") ?? [];
  const job = options.find((j) => j.id === id) ?? options[0];
  return (
    <main className="relay">
      <a href="/jelajah">← Magangkuy</a>
      <header>
        <small>RELAY / DEMO · 21 DES 2026</small>
        <h1>Magang mana yang cocok?</h1>
        <p>Bandingkan posisi berbayar dengan targetmu. Data contoh, bukan keputusan akademik.</p>
      </header>
      <div className="relayGrid">
        <section className="relayCard">
          <h2>Target pribadi</h2>
          <label>
            Batas minimum
            <select value={minimum} onChange={(e) => setMinimum(Number(e.target.value))}>
              {[12, 16, 20, 24].map((n) => (
                <option value={n} key={n}>
                  {n} minggu
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={remote}
              onChange={(e) => {
                setRemote(e.target.checked);
                setId("");
              }}
            />{" "}
            Hanya remote
          </label>
          {failed ? (
            <p role="alert">
              Katalog contoh tidak tersedia. <a href="/relay">Coba lagi</a>
            </p>
          ) : !jobs ? (
            <p role="status">Memuat…</p>
          ) : (
            <>
              <small>{options.length} POSISI TERBUKA</small>
              {options.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  aria-pressed={job === j}
                  onClick={() => setId(j.id)}
                >
                  {j.title} · {j.durationWeeks ?? "?"} minggu
                </button>
              ))}
            </>
          )}
        </section>
        {job && <Position key={`${job.id}:${minimum}`} job={job} minimum={minimum} />}
      </div>
      {job && (
        <span hidden id="relay-evidence">
          {JSON.stringify({
            simulationDate: exampleDate,
            minimumWeeks: minimum,
            selected: job.title,
            supervision: "unknown",
            paidOptions: options.map(({ title, company, mode, durationWeeks }) => ({
              title,
              company,
              mode,
              durationWeeks,
            })),
          })}
        </span>
      )}
      <Assistant />
    </main>
  );
}
