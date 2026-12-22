import {
  current,
  type Draft,
  duplicate,
  type Entry,
  externalEntry,
  sourceUrl,
  stages,
  validateDraft,
  wib,
} from "@mk/contracts/tracker";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ExternalLink,
  FilePenLine,
  Globe2,
  Link2,
  LockKeyhole,
  Send,
} from "lucide-react";
import { useState } from "react";
import { date, Modal } from "./panels";
import { readEntries, temporary, writeEntries } from "./tab-store";
import "./external.css";
import { ImportStart } from "./import-panel";

function end(closes: string) {
  return new Date(Date.parse(closes) - 1).toISOString();
}
export function Source({ row, edit }: { row: Entry; edit: () => void }) {
  const ext = row.external;
  if (!ext || (row.archived && !ext.source && !ext.closesAt)) return null;
  const source = sourceUrl(ext.source);
  const closed = ext.closesAt && Date.parse(ext.closesAt) <= Date.now();
  return (
    <div className="sourceInfo">
      {source && (
        <a href={source.href} target="_blank" rel="noopener noreferrer">
          <ExternalLink />
          <span>Buka {source.hostname} (tab baru)</span>
        </a>
      )}
      {ext.closesAt && (
        <p className={closed ? "past" : ""}>
          <CalendarDays />
          {closed ? "Tenggat lewat" : "Tenggat"} · {date(end(ext.closesAt))} WIB
        </p>
      )}
      {!row.archived && (
        <button type="button" onClick={edit}>
          <FilePenLine />
          Edit lowongan
        </button>
      )}
    </div>
  );
}
export function ExternalForm({
  row,
  cancel,
  saved,
  device,
}: {
  row: Entry | undefined;
  cancel: () => void;
  device?: (entry: Entry, draft: Draft, confirmed?: string) => Promise<Entry | undefined>;
  saved: (rows: Entry[], entry: Entry) => void;
}) {
  const [d, set] = useState<Draft>({
    title: row?.title ?? "",
    company: row?.company ?? "",
    source: row?.external?.source ?? "",
    deadline: row?.external?.closesAt ? wib(end(row.external.closesAt)) : "",
    sent: "",
    stage: "preparing",
    note: device ? (row?.notes[0]?.body ?? "") : "",
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateDraft>>({});
  const [match, setMatch] = useState<Entry>();
  const [failure, fail] = useState("");
  const today = wib(new Date().toISOString());
  function update(k: keyof Draft, v: string) {
    set({ ...d, [k]: v });
    fail("");
    setErrors((old) => {
      const next = { ...old };
      delete next[k];
      return next;
    });
  }
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (busy) return;
    const now = new Date().toISOString();
    const issues = validateDraft(d, now);
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    if (device) {
      setBusy(true);
      setMatch(undefined);
      try {
        const entry = externalEntry(d, now, row);
        if (row && d.note.trim() !== row.notes[0]?.body) {
          entry.notes = d.note.trim()
            ? [{ id: row.notes[0]?.id ?? crypto.randomUUID(), body: d.note.trim(), updated: now }]
            : [];
        }
        const other = await device(entry, d, match?.id);
        if (other) setMatch(other);
        else saved([], entry);
      } catch (e) {
        fail((e as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }
    const rows = readEntries();
    const other = duplicate(rows, d, row?.id);
    if (other && other.id !== match?.id) {
      setMatch(other);
      return;
    }
    setMatch(undefined);
    try {
      if (row && !rows.some((r) => r.id === row.id && r.version === row.version))
        throw Error("Lamaran berubah. Buka ulang detailnya.");
      const entry = externalEntry(d, now, row);
      saved(writeEntries([entry, ...rows.filter((r) => r.id !== entry.id)]), entry);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function field(
    k: "title" | "company" | "source" | "deadline" | "sent",
    label: string,
    example = "",
  ) {
    const optional = k === "source" || k === "deadline";
    const type = k === "sent" || k === "deadline" ? "date" : k === "source" ? "url" : "text";
    return (
      <div className="field">
        <label htmlFor={k}>
          {label}
          {optional && <span> · opsional</span>}
        </label>
        <input
          id={k}
          type={type}
          placeholder={example}
          value={d[k]}
          onChange={(e) => update(k, e.target.value)}
          required={!optional}
          maxLength={k === "source" ? 2048 : 140}
          max={k === "sent" ? today : undefined}
          aria-invalid={!!errors[k]}
          aria-describedby={errors[k] ? `${k}-error` : undefined}
        />
        {type === "date" && d[k] && !errors[k] && (
          <small>{date(`${d[k]}T00:00:00+07:00`)} WIB</small>
        )}
        {errors[k] && (
          <small id={`${k}-error`} role="alert">
            {errors[k]}
          </small>
        )}
      </div>
    );
  }
  return (
    <main className="external wrap">
      <button type="button" onClick={cancel}>
        <ArrowLeft />
        Kembali ke {device ? "ruang kerja" : row ? "detail" : "lamaran"}
      </button>
      <h1>{row ? "Edit lowongan eksternal" : "Tambah lamaran eksternal"}</h1>
      <p>
        {device
          ? "Simpan di browser pribadi ini. Pengguna lain di profil browser yang sama bisa membaca daftar ini. Hindari data sensitif."
          : "Catat posisi dari situs karier, media sosial, atau rekomendasi teman."}
      </p>
      {!row && (
        <ImportStart
          draft={d}
          apply={(next) => {
            set(next);
            setErrors({});
            fail("");
          }}
        />
      )}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <section>
          <h2>
            <BriefcaseBusiness />
            Informasi lowongan
          </h2>
          <div className="pair">
            {field("title", "Posisi", "Misalnya UI Designer")}
            {field("company", "Perusahaan", "Nama perusahaan")}
          </div>
          {field("source", "Tautan sumber", "https://…")}
          <small>
            <Link2 />
            Gunakan tautan publik tanpa token akses.
          </small>
          {!row && (
            <>
              <h2>
                <Send />
                Tahap lamaran
              </h2>
              <div className="pair" role="radiogroup" aria-label="Tahap awal">
                {(["preparing", "submitted"] as const).map((value) => (
                  <label className="choice" key={value}>
                    <input
                      type="radio"
                      name="stage"
                      checked={d.stage === value}
                      onChange={() => update("stage", value)}
                    />
                    {value === "preparing" ? "Persiapan" : "Sudah dilamar"}
                  </label>
                ))}
              </div>
            </>
          )}
          <div className="pair">
            {d.stage === "submitted" && field("sent", "Tanggal kirim (WIB)")}
            {field("deadline", "Tenggat (WIB)")}
          </div>
          {d.deadline && d.deadline < today && (
            <small className="past">Tenggat sudah lewat. Kamu tetap bisa mencatat riwayat.</small>
          )}
          {(!row || device) && (
            <div className="field">
              <label htmlFor="note">
                Catatan pribadi <span>· opsional</span>
              </label>
              <textarea
                id="note"
                rows={3}
                maxLength={4000}
                value={d.note}
                onChange={(e) => update("note", e.target.value)}
                placeholder="Misalnya, siapkan portofolio terbaru."
              />
            </div>
          )}
        </section>
        <aside>
          <div className="preview">
            <h2>
              <Globe2 />
              Eksternal
            </h2>
            <strong>{d.title.trim() || "Posisi magang"}</strong>
            <p>{d.company.trim() || "Nama perusahaan"}</p>
            <span className="stage">{stages[row ? current(row) : d.stage]}</span>
          </div>
          <p>
            <LockKeyhole />
            {device ? (
              "Tersimpan di perangkat ini sampai data situs dihapus."
            ) : (
              <>
                Gunakan data contoh.{" "}
                {temporary()
                  ? "Data hilang saat dimuat ulang."
                  : "Data hanya tersimpan di tab ini."}
              </>
            )}{" "}
            Tidak ada lamaran yang dikirim atau dipublikasikan.
          </p>
          {failure && <p role="alert">{failure}</p>}
          <button type="submit" disabled={busy} className="primary">
            <Check />
            {busy
              ? "Menyimpan…"
              : row
                ? "Simpan perubahan"
                : device
                  ? "Simpan di perangkat"
                  : "Simpan lamaran"}
          </button>
          <button type="button" onClick={cancel}>
            Batal
          </button>
        </aside>
      </form>
      {match && (
        <Modal title="Lamaran serupa ditemukan" close={() => setMatch(undefined)}>
          <div className="panelbody edit">
            <strong>
              {match.title} · {match.company}
            </strong>
            <p>
              {match.archived ? "Arsip" : "Daftar aktif"} · {stages[current(match)]}
            </p>
            <p>
              Posisi dan perusahaan atau tautan sumber sudah tercatat. Tetap simpan sebagai entri
              terpisah?
            </p>
            <div className="confirm">
              <button type="button" onClick={() => setMatch(undefined)}>
                Periksa lagi
              </button>
              <button type="button" className="primary" onClick={submit}>
                Tetap simpan
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
