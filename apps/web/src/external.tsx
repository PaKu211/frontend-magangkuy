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
  ImagePlus,
  Link2,
  LockKeyhole,
  Send,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { identity } from "./cloud-store";
import { JobCover } from "./job-cover";
import { safeCoverSrc, validateCoverFile, validateCoverInput } from "./job-media";
import { date, Modal } from "./panels";
import { readEntries, temporary, writeEntries } from "./tab-store";
import "./external.css";
import { ImportStart } from "./import-panel";

function end(closes: string) {
  return new Date(Date.parse(closes) - 1).toISOString();
}
export function Source({ row, edit }: { row: Entry; edit: () => void }) {
  const ext = row.external;
  if (!ext || (row.archived && !ext.source && !ext.closesAt && !ext.coverImage)) return null;
  const source = sourceUrl(ext.source);
  const closed = ext.closesAt && Date.parse(ext.closesAt) <= Date.now();
  return (
    <div className="sourceWrap">
      {safeCoverSrc(ext.coverImage) && (
        <JobCover
          src={ext.coverImage}
          field="Eksternal"
          company={row.company}
          size="detail"
          showField={false}
        />
      )}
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
    </div>
  );
}
export function ExternalForm({
  row,
  cancel,
  saved,
}: {
  row: Entry | undefined;
  cancel: () => void;
  saved: (rows: Entry[], entry: Entry) => void;
}) {
  const [d, set] = useState<Draft>({
    title: row?.title ?? "",
    company: row?.company ?? "",
    source: row?.external?.source ?? "",
    deadline: row?.external?.closesAt ? wib(end(row.external.closesAt)) : "",
    sent: "",
    stage: "preparing",
    note: "",
    coverImage: row?.external?.coverImage ?? "",
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateDraft>>({});
  const [coverError, setCoverError] = useState("");
  const [match, setMatch] = useState<Entry>();
  const [failure, fail] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const today = wib(new Date().toISOString());
  const isDataCover = Boolean(d.coverImage?.startsWith("data:image/"));
  function update(k: keyof Draft, v: string) {
    set({ ...d, [k]: v });
    fail("");
    if (k === "coverImage") setCoverError("");
    setErrors((old) => {
      const next = { ...old };
      delete next[k];
      return next;
    });
  }
  function handleCoverFile(file: File | undefined) {
    if (!file) return;
    const problem = validateCoverFile(file);
    if (problem) {
      setCoverError(problem);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const error = validateCoverInput(result);
      if (error) {
        setCoverError(error);
        return;
      }
      setCoverError("");
      update("coverImage", result);
    };
    reader.onerror = () => setCoverError("Foto gagal dibaca. Coba pilih file lain.");
    reader.readAsDataURL(file);
  }
  function submit() {
    const now = new Date().toISOString();
    const issues = validateDraft(d, now);
    const mediaError = validateCoverInput(d.coverImage ?? "");
    setErrors(issues);
    setCoverError(mediaError ?? "");
    const first = Object.keys(issues)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    if (mediaError) {
      document.getElementById("coverImage")?.focus();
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
        Kembali ke {row ? "detail" : "lamaran"}
      </button>
      <h1>{row ? "Edit lowongan eksternal" : "Tambah lamaran eksternal"}</h1>
      <p>Catat posisi dari situs karier, media sosial, atau rekomendasi teman.</p>
      {import.meta.env.MODE !== "public" && !row && (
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
          <div className="field">
            <label htmlFor="coverImage">
              Foto institusi atau sampul <span>· opsional</span>
            </label>
            {isDataCover ? (
              <div className="coverUploaded">
                <span>Foto lokal siap ditampilkan pada pratinjau.</span>
                <button
                  type="button"
                  onClick={() => {
                    update("coverImage", "");
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  Hapus foto
                </button>
              </div>
            ) : (
              <input
                id="coverImage"
                type="url"
                placeholder="https://contoh.id/foto-kantor.jpg"
                value={d.coverImage ?? ""}
                onChange={(e) => update("coverImage", e.target.value)}
                maxLength={2048}
                aria-invalid={!!coverError}
                aria-describedby={coverError ? "coverImage-error" : undefined}
              />
            )}
            <div className="coverActions">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="coverFileInput"
                hidden
                aria-label="Unggah foto institusi"
                onChange={(e) => handleCoverFile(e.target.files?.[0])}
              />
              <button
                type="button"
                className="coverPickBtn"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus aria-hidden="true" />
                {isDataCover ? "Ganti foto lokal" : "Unggah foto lokal"}
              </button>
              {!isDataCover && d.coverImage && (
                <button type="button" onClick={() => update("coverImage", "")}>
                  <Trash2 aria-hidden="true" />
                  Pakai sampul default
                </button>
              )}
            </div>
            {coverError ? (
              <small id="coverImage-error" role="alert">
                {coverError}
              </small>
            ) : (
              <small>
                Kosongkan untuk memakai sampul default otomatis. File lokal PNG/JPG/WEBP maks 400 KB
                {identity() ? "disimpan di akunmu." : "hanya disimpan di tab ini."}
              </small>
            )}
          </div>
          {!row && (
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
          <div className="previewCard">
            <JobCover
              src={d.coverImage}
              field="Eksternal"
              company={d.company.trim() || "MK"}
              size="preview"
              showField={false}
            />
            <div className="preview">
              <h2>
                <Globe2 />
                Eksternal
              </h2>
              <strong>{d.title.trim() || "Posisi magang"}</strong>
              <p>{d.company.trim() || "Nama perusahaan"}</p>
              <span className="stage">{stages[row ? current(row) : d.stage]}</span>
            </div>
          </div>
          <p>
            <LockKeyhole />
            {import.meta.env.MODE !== "public" && "Gunakan data contoh. "}
            {temporary()
              ? "Data hilang saat dimuat ulang."
              : identity()
                ? "Catatan disimpan di akun pribadi."
                : "Data hanya tersimpan di tab ini."}{" "}
            Tidak ada lamaran yang dikirim atau dipublikasikan.
          </p>
          {failure && <p role="alert">{failure}</p>}
          <button type="submit" className="primary">
            <Check />
            {row ? "Simpan perubahan" : "Simpan lamaran"}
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
