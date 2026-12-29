import {
  days,
  type Facet,
  facets,
  filterJobs,
  type Job,
  keys,
  label,
  value,
} from "@mk/contracts/catalog";
import {
  BadgeCheck,
  Bookmark,
  Boxes,
  CalendarDays,
  Check,
  Layers,
  Orbit,
  ShieldCheck,
  Sprout,
  Sun,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { JobCover } from "./job-cover";
import { PublicSummary } from "./public-summary";
import { closed, useListingClosed } from "./use-listing-closed";

const icons = [Orbit, Layers, Boxes, Sprout, Sun, ShieldCheck];
export function Logo({ j }: { j: Pick<Job, "logo"> }) {
  const Icon = icons[j.logo] ?? Orbit;
  return (
    <span className={`logo logo${j.logo}`}>
      <Icon aria-hidden="true" />
    </span>
  );
}
export function money(j: Job) {
  if (j.live?.payType === "paid") {
    const { min, max, period } = j.live;
    const rupiah = (n: string) => `Rp${BigInt(n).toLocaleString("id-ID")}`;
    const amount = min
      ? rupiah(min) + (max && min !== max ? ` – ${rupiah(max)}` : "")
      : max
        ? `Hingga ${rupiah(max)}`
        : "Berbayar";
    const unit = new Map([
      ["month", "bulan"],
      ["week", "minggu"],
      ["day", "hari"],
      ["hour", "jam"],
    ]);
    return period ? `${amount} / ${unit.get(period) ?? period}` : amount;
  }
  return j.pay === null
    ? "Belum disebutkan"
    : j.pay === 0
      ? "Tanpa uang saku"
      : `Rp${j.pay.toLocaleString("id-ID")} / bulan`;
}
export function date(s: string) {
  return new Date(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}
export function Due({ j }: { j: Job }) {
  const d = days(j);
  return (
    <span className={d !== null && d <= 7 ? "due urgent" : "due"}>
      <CalendarDays />
      {d === null
        ? "Tanpa info tenggat"
        : d < 0
          ? "Ditutup"
          : d === 0
            ? "Tutup hari ini"
            : `${d} hari lagi`}
    </span>
  );
}
export function Company({ j }: { j: Job }) {
  return (
    <span className="company">
      {j.company}
      {j.verified && <BadgeCheck role="img" aria-label="Mitra kampus" />}
    </span>
  );
}
export function Save({
  j,
  active,
  toggle,
  describedBy,
  long = false,
}: {
  j: Job;
  active: boolean;
  toggle: () => void;
  describedBy?: string;
  long?: boolean;
}) {
  return (
    <button
      type="button"
      className={long ? "primary" : "save"}
      aria-label={`Simpan ${j.title}`}
      aria-describedby={describedBy}
      aria-pressed={active}
      onClick={toggle}
    >
      <Bookmark fill={active ? "currentColor" : "none"} />
      {long && (active ? "Tersimpan" : "Simpan lowongan")}
    </button>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      aria-labelledby="panel-title"
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="paneltop">
        <h2 id="panel-title">{title}</h2>
        <button type="button" aria-label="Tutup" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function flip(p: URLSearchParams, k: Facet, v: string) {
  const n = new URLSearchParams(p);
  if (n.has(k, v)) n.delete(k, v);
  else n.append(k, v);
  return n;
}
export function Filters({
  jobs,
  base,
  options,
  p,
  commit,
}: {
  jobs: Job[];
  base: Job[];
  options: Record<string, string[]> | undefined;
  p: URLSearchParams;
  commit: (next: URLSearchParams) => void;
}) {
  const [draft, setDraft] = useState(p);
  return (
    <>
      <div className="panelbody">
        {keys.map((k) => (
          <fieldset key={k}>
            <legend>{facets[k]}</legend>
            {(options?.[k] ?? [...new Set(jobs.map((j) => value(j, k)))].sort()).map((v) => (
              <label key={v}>
                <input
                  type="checkbox"
                  checked={draft.has(k, v)}
                  onChange={() => setDraft(flip(draft, k, v))}
                />
                {label(k, v)}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            const next = new URLSearchParams(draft);
            for (const key of keys) next.delete(key);
            setDraft(next);
          }}
        >
          Atur ulang
        </button>
        <button type="button" className="primary" onClick={() => commit(draft)}>
          {options ? "Tampilkan hasil" : `Tampilkan ${filterJobs(base, draft).length} hasil`}
        </button>
      </div>
    </>
  );
}
export function Details({ j }: { j: Job }) {
  const expired = useListingClosed(j.live);
  return (
    <div className="panelbody detail">
      <JobCover src={j.coverImage} field={j.field} company={j.company} size="detail" />
      <div className="identity">
        <Logo j={j} />
        <div>
          <h3>{j.title}</h3>
          <Company j={j} />
        </div>
      </div>
      <dl>
        {facts.map(([name, fn]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{fn(j)}</dd>
          </div>
        ))}
      </dl>
      {import.meta.env.MODE === "public" ? (
        <p>
          Periksa tugas, syarat, fasilitas dan ketersediaan posisi terbaru di halaman resmi
          perekrut.
        </p>
      ) : (
        <>
          <h4>Tanggung jawab</h4>
          <p>{j.task}</p>
          <h4>Persyaratan</h4>
          <p>{j.requirement}</p>
          <div className="tags">
            {j.skills.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <h4>Fasilitas</h4>
          <p>{j.benefits}</p>
        </>
      )}
      {import.meta.env.MODE === "public" &&
        import.meta.env.VITE_CLERK_PILOT !== "yes" &&
        !expired && <PublicSummary key={j.id} id={j.id} />}
      <h4>Sumber dan pendaftaran</h4>
      {j.live ? (
        <div className="liveSource">
          <strong>
            {j.live.channel === "redirect" ? "Pendaftaran eksternal" : "Pendaftaran internal"}
          </strong>
          <p>
            Terbit {date(j.published)} · {j.company}
          </p>
          {expired ? (
            <p>Pendaftaran sudah ditutup.</p>
          ) : j.live.channel === "internal" ? (
            <p>
              Siapkan CV dan atur pengingat di Lamaran. Catatan hanya tersimpan di tab ini dan tidak
              dikirim ke perusahaan.
            </p>
          ) : j.live.url ? (
            <a
              onClick={(e) => {
                if (closed(j.live)) e.preventDefault();
              }}
              href={j.live.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Buka pendaftaran di {new URL(j.live.url).hostname} ↗
            </a>
          ) : (
            <p>Tautan pendaftaran tidak tersedia.</p>
          )}
        </div>
      ) : import.meta.env.MODE === "public" ? null : (
        <p>
          Data simulasi Magangkuy · Diperiksa {date(j.published)}.{" "}
          {days(j) !== null && Number(days(j)) < 0
            ? "Pendaftaran sudah ditutup."
            : "Lowongan contoh ini tidak menerima lamaran."}
        </p>
      )}
    </div>
  );
}
const facts: [string, (j: Job) => string][] = [
  ["Lokasi", (j) => j.city],
  ["Sistem kerja", (j) => j.mode],
  ["Durasi", (j) => (j.durationWeeks ? `${j.durationWeeks} minggu` : "Belum disebutkan")],
  ["Uang saku", money],
  [
    "Tenggat",
    (j) =>
      j.live?.closesAt
        ? `${new Date(Date.parse(j.live.closesAt) - (j.live.closesAt.endsWith("T17:00:00.000Z") ? 1 : 0)).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB`
        : j.deadline
          ? `${date(j.deadline)} · 23.59 WIB`
          : "Belum disebutkan",
  ],
  ["Sumber", (j) => (j.verified ? "Mitra kampus" : "Sumber eksternal")],
];
export function Compare({
  jobs,
  ids,
  toggle,
}: {
  jobs: Job[];
  ids: string[];
  toggle: (id: string) => void;
}) {
  const selected = jobs.filter((j) => ids.includes(j.id));
  return (
    <div className="panelbody">
      {selected.length >= 2 ? (
        <table>
          <caption>
            Perbandingan {selected.length} lowongan{import.meta.env.MODE !== "public" && " contoh"}
          </caption>
          <thead>
            <tr>
              {selected.map((j) => (
                <th scope="col" key={j.id}>
                  <Logo j={j} />
                  {j.title}
                  <small>{j.company}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...facts, ["Keahlian", (j: Job) => j.skills.join(", ")] as const].map(
              ([name, fn]) => (
                <tr key={name}>
                  {selected.map((j) => (
                    <td key={j.id} className={name === "Uang saku" ? "amount" : undefined}>
                      <small>{name}</small>
                      {fn(j)}
                    </td>
                  ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      ) : (
        <p>Pilih dua atau tiga lowongan untuk melihat perbedaannya.</p>
      )}
      <h4>Pilihanmu ({selected.length}/3)</h4>
      {jobs.map((j) => (
        <button
          className="choice"
          type="button"
          key={j.id}
          aria-pressed={ids.includes(j.id)}
          disabled={ids.length >= 3 && !ids.includes(j.id)}
          onClick={() => toggle(j.id)}
        >
          <Logo j={j} />
          <span>
            {j.title}
            <small>{j.company}</small>
          </span>
          {ids.includes(j.id) && <Check />}
        </button>
      ))}
    </div>
  );
}
