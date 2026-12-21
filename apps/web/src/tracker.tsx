import type { Job } from "@mk/contracts/catalog";
import {
  type Action,
  csv,
  current,
  type Entry,
  type Stage,
  sample,
  stages,
  transitions,
} from "@mk/contracts/tracker";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Download,
  FilePenLine,
  History,
  MapPin,
  NotebookPen,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Logo, Modal } from "./panels";
import { changeEntry, readEntries, temporary, writeEntries } from "./tab-store";
import "./tracker.css";

const stamp = (at: string) =>
  `${new Date(at).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  })} WIB`;
type Editor =
  | { kind: "stage" }
  | { kind: "note"; id?: string }
  | { kind: "remove"; id: string }
  | { kind: "archive" }
  | { kind: "export" }
  | { kind: "clear" };
function download(rows: Entry[], format: "csv" | "json") {
  const file = new Blob(
    [format === "csv" ? csv(rows) : JSON.stringify({ schema: 1, applications: rows }, null, 2)],
    { type: format === "csv" ? "text/csv;charset=utf-8" : "application/json" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `magangkuy-lamaran.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function Badge({ row }: { row: Entry }) {
  return <span className={`stage ${current(row)}`}>{stages[current(row)]}</span>;
}
type OpenEditor = (mode: Editor) => void;
function Timeline({ row, open }: { row: Entry; open: OpenEditor }) {
  const active = current(row);
  return (
    <section className="record" aria-label="Rincian lamaran">
      <div className="identity">
        <Logo j={row} />
        <div>
          <h2>{row.title}</h2>
          <p>{row.company}</p>
        </div>
      </div>
      <div className="place">
        <MapPin />
        {row.city} · {row.mode} <Badge row={row} />
      </div>
      <div className="recordActions">
        {!row.archived &&
          (transitions[active].length ? (
            <button className="primary" type="button" onClick={() => open({ kind: "stage" })}>
              Ubah tahap <ArrowRight />
            </button>
          ) : (
            <small>Seleksi selesai</small>
          ))}
        <button type="button" onClick={() => open({ kind: "archive" })}>
          {row.archived ? (
            <>
              <RotateCcw />
              Pulihkan
            </>
          ) : (
            <>
              <Archive />
              Arsipkan
            </>
          )}
        </button>
      </div>
      <section className="history">
        <h3>
          <History />
          Riwayat tahap
        </h3>
        <ol>
          {row.history
            .slice()
            .reverse()
            .map((event, i) => (
              <li key={event.seq} aria-current={i === 0 ? "step" : undefined}>
                <span>
                  <Check />
                </span>
                <div>
                  <strong>{stages[event.stage]}</strong>
                  <small>{stamp(event.at)} · Dicatat sendiri</small>
                </div>
              </li>
            ))}
        </ol>
      </section>
      <section className="notes">
        <div>
          <h3>
            <NotebookPen />
            Catatan pribadi
          </h3>
          {!row.archived && (
            <button type="button" onClick={() => open({ kind: "note" })}>
              <Plus />
              Tambah catatan
            </button>
          )}
        </div>
        {!row.notes.length && <p>Belum ada catatan.</p>}
        {row.notes.map((n) => (
          <div className="note" key={n.id}>
            <p>{n.body}</p>
            <div>
              <small>{stamp(n.updated)}</small>
              {!row.archived && (
                <>
                  <button
                    type="button"
                    aria-label="Edit catatan"
                    onClick={() => open({ kind: "note", id: n.id })}
                  >
                    <FilePenLine />
                  </button>
                  <button
                    type="button"
                    aria-label="Hapus catatan"
                    onClick={() => open({ kind: "remove", id: n.id })}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </section>
    </section>
  );
}

export function Tracker({
  jobs,
  url,
  go,
}: {
  jobs: Job[];
  url: URL;
  go: (path: string, replace?: boolean, fromList?: boolean) => void;
}) {
  const [rows, setRows] = useState(readEntries);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [archive, setArchive] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [body, setBody] = useState("");
  const [stage, setStage] = useState<Stage | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const id = url.pathname.split("/")[2];
  const matches = rows.filter(
    (r) =>
      r.archived === archive &&
      (!filter || current(r) === filter) &&
      [r.title, r.company].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = id ? rows.find((r) => r.id === id) : matches[0];
  const counts = rows.filter((r) => !r.archived);
  const pending = counts.filter(
    (r) => transitions[current(r)].length > 0 && current(r) !== "preparing",
  ).length;
  useEffect(() => {
    function reset() {
      setEditor(null);
      setError("");
    }
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);
  function list() {
    if (id) go("/lamaran", true);
  }
  function resetFilters() {
    setQuery("");
    setFilter("");
    list();
  }
  function back() {
    if (history.state?.fromList) history.back();
    else list();
  }
  function open(action: Editor) {
    setError("");
    setMessage("");
    setStage("");
    setBody(
      action.kind === "note" ? (selected?.notes.find((n) => n.id === action.id)?.body ?? "") : "",
    );
    setEditor(action);
  }
  function save(action: Action) {
    if (!selected) return;
    try {
      setRows(changeEntry(selected, action));
      setEditor(null);
      if (action.type === "archive") {
        resetFilters();
        setArchive(action.archived);
        setMessage(action.archived ? "Lamaran dipindahkan ke Arsip." : "Lamaran dipulihkan.");
      } else if (action.type === "stage") {
        setFilter("");
        if (!id) go(`/lamaran/${selected.id}`, false, true);
        setMessage("Tahap diperbarui.");
      } else setMessage(action.type === "remove" ? "Catatan dihapus." : "Catatan disimpan.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function replace(next: Entry[]) {
    try {
      setRows(writeEntries(next));
      resetFilters();
      setArchive(false);
      setEditor(null);
      setMessage("");
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const tab = (archived: boolean) => {
    setArchive(archived);
    resetFilters();
    setMessage("");
  };
  const cancel = (
    <button type="button" onClick={() => setEditor(null)}>
      Batal
    </button>
  );
  const warning = error && <p role="alert">{error}</p>;
  return (
    <main className={`wrap tracker${id ? " hasDetail" : ""}`}>
      <div className="overview">
        <div className="trackHead">
          <div>
            <h1>Lamaran saya</h1>
            <p>Catatan simulasi · Tidak ada data yang dikirim ke perusahaan.</p>
          </div>
          <div>
            <button
              type="button"
              className="outline"
              disabled={!rows.length}
              onClick={() => open({ kind: "export" })}
            >
              <Download />
              Ekspor
            </button>
            <button type="button" className="primary" onClick={() => go("/jelajah")}>
              <Plus />
              Catat lamaran
            </button>
          </div>
        </div>
        <div className="numbers">
          {(
            [
              ["Persiapan", counts.filter((r) => current(r) === "preparing").length],
              ["Dalam proses", pending],
              ["Diterima", counts.filter((r) => current(r) === "accepted").length],
              [
                "Tidak lanjut",
                counts.filter((r) => ["rejected", "declined", "withdrawn"].includes(current(r)))
                  .length,
              ],
            ] as const
          ).map(([name, n]) => (
            <div key={name}>
              <strong>{n}</strong>
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="privacy">
        {temporary()
          ? "Penyimpanan tab tidak tersedia. Data hilang saat halaman dimuat ulang."
          : "Data hanya di tab ini. Ekspor sebelum menutupnya."}{" "}
        Gunakan data contoh.
      </p>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {!editor && warning}
      {!rows.length && !id ? (
        <section className="welcome">
          <BriefcaseBusiness />
          <h2>Mulai lacak lamaranmu</h2>
          <p>Pilih posisi di Jelajah, buka detail, lalu tekan “Catat lamaran”.</p>
          <button type="button" className="primary" onClick={() => go("/jelajah")}>
            Jelajahi lowongan <ArrowRight />
          </button>
          <button
            type="button"
            disabled={!jobs.length}
            onClick={() => replace(sample(jobs, Date.now()))}
          >
            Coba 5 contoh lamaran
          </button>
        </section>
      ) : (
        <div className="workbench">
          <section className="inbox" aria-label="Daftar lamaran">
            <div className="switch">
              <button type="button" aria-pressed={!archive} onClick={() => tab(false)}>
                Daftar ({counts.length})
              </button>
              <button type="button" aria-pressed={archive} onClick={() => tab(true)}>
                Arsip ({rows.length - counts.length})
              </button>
            </div>
            <div className="tools">
              <div>
                <Search />
                <input
                  type="search"
                  aria-label="Cari lamaran"
                  value={query}
                  placeholder="Cari lamaran"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    list();
                  }}
                />
              </div>
              <select
                aria-label="Filter tahap"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  list();
                }}
              >
                <option value="">Semua tahap</option>
                {Object.entries(stages).map(([code, name]) => (
                  <option value={code} key={code}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {matches.map((r) => (
              <button
                type="button"
                className="item"
                key={r.id}
                aria-current={selected?.id === r.id ? "true" : undefined}
                onClick={() => {
                  setMessage("");
                  go(`/lamaran/${r.id}`, !!id, true);
                }}
              >
                <Logo j={r} />
                <span>
                  <strong>{r.title}</strong>
                  <small>{r.company}</small>
                  <Badge row={r} />
                </span>
                <ChevronRight />
              </button>
            ))}
            {!matches.length && (
              <div className="empty">
                <p>
                  {filter || query
                    ? "Tidak ada lamaran yang cocok."
                    : archive
                      ? "Arsip masih kosong."
                      : "Tidak ada lamaran aktif."}
                </p>
                {(filter || query) && (
                  <button type="button" onClick={resetFilters}>
                    Hapus filter
                  </button>
                )}
              </div>
            )}
          </section>
          <div className="focusPane">
            <button type="button" className="return" onClick={back}>
              <ArrowLeft />
              Semua lamaran
            </button>
            {selected ? (
              <Timeline row={selected} open={open} />
            ) : (
              <section className="empty">
                <p>
                  {id
                    ? "Lamaran tidak ditemukan di tab ini."
                    : "Pilih lamaran untuk melihat riwayat."}
                </p>
                {id && (
                  <button type="button" onClick={list}>
                    Kembali ke daftar
                  </button>
                )}
              </section>
            )}
          </div>
        </div>
      )}
      {!!rows.length && (
        <button className="clearTab" type="button" onClick={() => open({ kind: "clear" })}>
          Hapus semua data lamaran di tab ini
        </button>
      )}
      {editor && (
        <Modal
          title={
            {
              stage: "Ubah tahap",
              archive: selected?.archived ? "Pulihkan lamaran" : "Arsipkan lamaran",
              note: "Catatan pribadi",
              remove: "Hapus catatan",
              export: "Ekspor lamaran",
              clear: "Hapus semua lamaran",
            }[editor.kind]
          }
          close={() => setEditor(null)}
        >
          <div className="panelbody edit">
            {editor.kind === "export" ? (
              <>
                <p>
                  Ekspor semua {rows.length} lamaran, termasuk arsip. Simpan berkas di perangkat
                  pribadi.
                </p>
                <button type="button" onClick={() => download(rows, "csv")}>
                  <Download />
                  CSV · Ringkasan tanpa catatan
                </button>
                <button type="button" onClick={() => download(rows, "json")}>
                  <Download />
                  JSON · Termasuk riwayat dan catatan
                </button>
              </>
            ) : editor.kind === "clear" ? (
              <>
                <p>
                  Semua {rows.length} lamaran, riwayat dan catatan di tab ini akan dihapus. Tindakan
                  ini tidak dapat dibatalkan.
                </p>
                <div className="confirm">
                  {cancel}
                  <button type="button" className="danger" onClick={() => replace([])}>
                    Hapus semua
                  </button>
                </div>
              </>
            ) : (
              selected && (
                <>
                  <strong>
                    {selected.title} · {selected.company}
                  </strong>
                  {editor.kind === "note" && (
                    <>
                      <textarea
                        maxLength={4000}
                        aria-label="Isi catatan"
                        placeholder="Misalnya, materi yang perlu disiapkan untuk wawancara"
                        rows={6}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                      />
                      <small>{body.length}/4.000 · Jangan tulis data sensitif.</small>
                      <div className="confirm">
                        {cancel}
                        <button
                          type="button"
                          className="primary"
                          disabled={!body.trim()}
                          onClick={() =>
                            save({ type: "note", id: editor.id ?? crypto.randomUUID(), body })
                          }
                        >
                          Simpan catatan
                        </button>
                      </div>
                    </>
                  )}
                  {editor.kind === "remove" && (
                    <>
                      <p>Catatan ini akan dihapus permanen.</p>
                      <div className="confirm">
                        {cancel}
                        <button
                          type="button"
                          className="danger"
                          onClick={() => save({ type: "remove", id: editor.id })}
                        >
                          Hapus
                        </button>
                      </div>
                    </>
                  )}
                  {editor.kind === "archive" && (
                    <>
                      <p>
                        {selected.archived
                          ? "Kembalikan ke daftar aktif."
                          : "Pindahkan ke arsip tanpa menarik lamaran. Pulihkan untuk mengedit kembali."}{" "}
                        Riwayat dan catatan tetap ada.
                      </p>
                      <div className="confirm">
                        {cancel}
                        <button
                          type="button"
                          className="primary"
                          onClick={() => save({ type: "archive", archived: !selected.archived })}
                        >
                          {selected.archived ? "Pulihkan" : "Arsipkan"}
                        </button>
                      </div>
                    </>
                  )}
                  {editor.kind === "stage" && (
                    <>
                      <p>Tahap sekarang · {stages[current(selected)]}</p>
                      <select
                        aria-label="Tahap berikutnya"
                        value={stage}
                        onChange={(e) => setStage(e.target.value as Stage)}
                      >
                        <option value="">Pilih tahap berikutnya</option>
                        {transitions[current(selected)].map((s) => (
                          <option key={s} value={s}>
                            {stages[s]}
                          </option>
                        ))}
                      </select>
                      <p>
                        {stage && !transitions[stage].length
                          ? "Tahap akhir ini tidak dapat diubah lagi. "
                          : ""}
                        Perubahan hanya dicatat di tab ini. Tidak ada pengiriman atau penarikan
                        lamaran ke perusahaan.
                      </p>
                      <div className="confirm">
                        {cancel}
                        <button
                          type="button"
                          className="primary"
                          disabled={!stage}
                          onClick={() => stage && save({ type: "stage", stage })}
                        >
                          {stage === "submitted" ? "Saya sudah melamar" : "Simpan tahap"}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )
            )}
            {warning}
          </div>
        </Modal>
      )}
    </main>
  );
}
