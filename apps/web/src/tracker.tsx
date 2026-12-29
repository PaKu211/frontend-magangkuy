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
  BellPlus,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Download,
  FilePenLine,
  Globe2,
  History,
  Kanban,
  List,
  MapPin,
  NotebookPen,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Attachments } from "./attachments";
import { groupKanban, mergeEntries, parseBackupJson, serializeBackup } from "./backup";
import { identity } from "./cloud-store";
import { ExternalForm, Source } from "./external";
import { date, Logo, Modal } from "./panels";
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
  const file = new Blob([format === "csv" ? csv(rows) : serializeBackup(rows)], {
    type: format === "csv" ? "text/csv;charset=utf-8" : "application/json",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `magangkuy-lamaran.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function EntryIcon({ row }: { row: Entry }) {
  return row.external ? (
    <span className="logo externalIcon" aria-hidden="true">
      {row.company.slice(0, 1).toUpperCase()}
    </span>
  ) : (
    <Logo j={row} />
  );
}
function Badge({ row }: { row: Entry }) {
  return <span className={`stage ${current(row)}`}>{stages[current(row)]}</span>;
}
type OpenEditor = (mode: Editor) => void;
function Timeline({
  row,
  open,
  edit,
  remind,
  attach,
  manage,
}: {
  attach: (pins: import("@mk/contracts/documents").Pin[]) => boolean;
  manage: () => void;
  remind: () => void;
  row: Entry;
  open: OpenEditor;
  edit: () => void;
}) {
  const active = current(row);
  return (
    <section className="record" aria-label="Rincian lamaran">
      <div className="identity">
        <EntryIcon row={row} />
        <div>
          <h2>{row.title}</h2>
          <p>{row.company}</p>
        </div>
      </div>
      <div className="place">
        {row.external ? (
          <>
            <Globe2 />
            Eksternal
          </>
        ) : (
          <>
            <MapPin />
            {row.city} · {row.mode}
          </>
        )}{" "}
        <Badge row={row} />
      </div>
      <Source row={row} edit={edit} />
      <div className="recordActions">
        {!row.archived &&
          (transitions[active].length ? (
            <button className="primary" type="button" onClick={() => open({ kind: "stage" })}>
              Ubah tahap <ArrowRight />
            </button>
          ) : (
            <small>Seleksi selesai</small>
          ))}
        {!row.archived && transitions[active].length > 0 && (
          <button type="button" onClick={remind}>
            <BellPlus />
            Atur pengingat
          </button>
        )}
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
      {import.meta.env.MODE !== "public" && (
        <Attachments key={row.id} row={row} save={attach} manage={manage} />
      )}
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
                  <small>
                    {event.dateOnly ? `${date(event.at)} WIB` : stamp(event.at)} · Dicatat sendiri
                  </small>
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
  const [view, setView] = useState<"list" | "board">("list");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [archive, setArchive] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [body, setBody] = useState("");
  const [stage, setStage] = useState<Stage | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [pendingBackup, setPendingBackup] = useState<{
    applications: Entry[];
    skipped: number;
  } | null>(null);
  const [backupError, setBackupError] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const id = url.pathname.split("/")[2];
  const matches = rows.filter(
    (r) =>
      r.archived === archive &&
      (!origin || (origin === "external") === !!r.external) &&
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
    setOrigin("");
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
    setBackupError("");
    setPendingBackup(null);
    setMessage("");
    setStage("");
    setBody(
      action.kind === "note" ? (selected?.notes.find((n) => n.id === action.id)?.body ?? "") : "",
    );
    setEditor(action);
  }
  async function readBackupFile(file: File | undefined) {
    if (!file) return;
    setBackupError("");
    setPendingBackup(null);
    if (!/\.json$/i.test(file.name) && file.type && file.type !== "application/json") {
      setBackupError("Pilih berkas cadangan dengan ekstensi .json.");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        setBackupError(parsed.error);
        return;
      }
      setPendingBackup({ applications: parsed.applications, skipped: parsed.skipped });
    } catch {
      setBackupError("Berkas cadangan gagal dibaca.");
    }
  }
  function applyBackup(mode: "merge" | "replace") {
    if (!pendingBackup) return;
    try {
      const result = mergeEntries(rows, pendingBackup.applications, mode);
      setRows(writeEntries(result.rows));
      setPendingBackup(null);
      setBackupError("");
      setEditor(null);
      resetFilters();
      setArchive(false);
      setMessage(
        mode === "replace"
          ? `Cadangan dipulihkan (${result.added} lamaran).`
          : `${result.added} lamaran ditambahkan${result.skipped ? `, ${result.skipped} dilewati karena sudah ada` : ""}.`,
      );
    } catch (e) {
      setBackupError((e as Error).message);
    }
  }
  function quickAdvance(entry: Entry, nextStage: Stage) {
    try {
      setError("");
      setRows(changeEntry(entry, { type: "stage", stage: nextStage }));
      setMessage(`${entry.title} dipindahkan ke ${stages[nextStage]}.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function save(action: Action) {
    if (!selected) return false;
    try {
      setError("");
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
      } else if (action.type === "attachments") setMessage("Lampiran disimpan.");
      else setMessage(action.type === "remove" ? "Catatan dihapus." : "Catatan disimpan.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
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
  const editing =
    url.pathname.endsWith("/edit") && selected?.external && !selected.archived
      ? selected
      : undefined;
  if (id === "baru" || editing)
    return (
      <ExternalForm
        key={id}
        row={editing}
        cancel={() => go(editing ? `/lamaran/${editing.id}` : "/lamaran", true)}
        saved={(next, row) => {
          setRows(next);
          setArchive(false);
          setQuery("");
          setFilter("");
          setOrigin("");
          setMessage(editing ? "Perubahan disimpan." : "Lamaran eksternal dicatat.");
          go(`/lamaran/${row.id}`, true);
        }}
      />
    );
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
            <p>Catatan pribadi · Tidak ada data yang dikirim ke perusahaan.</p>
          </div>
          <div>
            <button type="button" className="outline" onClick={() => open({ kind: "export" })}>
              <Download />
              Cadangan
            </button>
            <button type="button" className="primary" onClick={() => go("/lamaran/baru")}>
              <Plus />
              Tambah eksternal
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
          : identity()
            ? "Catatan tersimpan di akun pribadi dan bisa dibuka di perangkat lain."
            : "Data hanya di tab ini. Ekspor sebelum menutupnya."}{" "}
        {import.meta.env.MODE !== "public" && "Gunakan data contoh."}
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
          <p>
            Pilih posisi di Jelajah atau tekan “Tambah eksternal” untuk lowongan dari luar katalog.
          </p>
          <button type="button" className="primary" onClick={() => go("/jelajah")}>
            Jelajahi lowongan <ArrowRight />
          </button>
          {import.meta.env.MODE !== "public" && (
            <button
              type="button"
              disabled={!jobs.length}
              onClick={() => replace(sample(jobs, Date.now()))}
            >
              Coba 5 contoh lamaran
            </button>
          )}
        </section>
      ) : (
        <>
          {!id && (
            <div className="trackerToolbar">
              <fieldset className="switch" aria-label="Status arsip">
                <button type="button" aria-pressed={!archive} onClick={() => tab(false)}>
                  Aktif ({counts.length})
                </button>
                <button type="button" aria-pressed={archive} onClick={() => tab(true)}>
                  Arsip ({rows.length - counts.length})
                </button>
              </fieldset>
              <fieldset className="viewToggle" aria-label="Mode tampilan lamaran">
                <button
                  type="button"
                  aria-pressed={view === "list"}
                  onClick={() => setView("list")}
                >
                  <List aria-hidden="true" />
                  Daftar
                </button>
                <button
                  type="button"
                  aria-pressed={view === "board"}
                  onClick={() => setView("board")}
                >
                  <Kanban aria-hidden="true" />
                  Papan tahap
                </button>
              </fieldset>
            </div>
          )}
          {view === "board" && !id ? (
            <section className="boardWrap" aria-label="Papan tahap lamaran">
              <div className="boardFilters">
                <div className="boardSearch">
                  <Search aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Cari di papan tahap"
                    value={query}
                    placeholder="Cari posisi atau perusahaan"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter sumber di papan"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                >
                  <option value="">Semua sumber</option>
                  <option value="external">Eksternal</option>
                  <option value="catalog">Katalog</option>
                </select>
              </div>
              <div className="kanbanGrid">
                {groupKanban(
                  rows.filter(
                    (r) =>
                      r.archived === archive &&
                      (!origin || (origin === "external") === !!r.external) &&
                      [r.title, r.company]
                        .join(" ")
                        .toLowerCase()
                        .includes(query.trim().toLowerCase()),
                  ),
                ).map((col) => (
                  <div className={`kanbanCol tone-${col.tone}`} key={col.id}>
                    <header className="kanbanHead">
                      <h3>{col.label}</h3>
                      <span className="num">{col.items.length}</span>
                    </header>
                    <div className="kanbanCards">
                      {!col.items.length && <p className="kanbanEmpty">Belum ada lamaran</p>}
                      {col.items.map((item) => {
                        const nextOptions = transitions[current(item)];
                        const stageOrder = current(item);
                        const preferred: Partial<Record<Stage, Stage>> = {
                          interview: "offered",
                        };
                        const candidate = preferred[stageOrder];
                        const quickNext = item.archived
                          ? undefined
                          : candidate && nextOptions.includes(candidate)
                            ? candidate
                            : nextOptions[0];
                        return (
                          <article className="kanbanCard" key={item.id}>
                            <div className="kanbanCardTop">
                              <EntryIcon row={item} />
                              <div>
                                <strong>{item.title}</strong>
                                <small>{item.company}</small>
                              </div>
                            </div>
                            <div className="kanbanMeta">
                              <Badge row={item} />
                              {item.external ? (
                                <small>Eksternal</small>
                              ) : (
                                <small>{item.city}</small>
                              )}
                            </div>
                            {(item.notes.length > 0 || (item.attachments?.length ?? 0) > 0) && (
                              <small className="kanbanCounts">
                                {item.notes.length > 0 ? `${item.notes.length} catatan` : ""}
                                {item.notes.length > 0 && (item.attachments?.length ?? 0) > 0
                                  ? " · "
                                  : ""}
                                {(item.attachments?.length ?? 0) > 0
                                  ? `${item.attachments?.length ?? 0} lampiran`
                                  : ""}
                              </small>
                            )}
                            <div className="kanbanActions">
                              <button
                                type="button"
                                onClick={() => {
                                  setMessage("");
                                  go(`/lamaran/${item.id}`, false, true);
                                }}
                              >
                                Detail
                              </button>
                              {quickNext && (
                                <button
                                  type="button"
                                  className="kanbanNext"
                                  onClick={() => quickAdvance(item, quickNext)}
                                >
                                  Ke {stages[quickNext]}
                                  <ArrowRight aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="workbench">
              <section className="inbox" aria-label="Daftar lamaran">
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
                <select
                  className="origins"
                  aria-label="Filter sumber"
                  value={origin}
                  onChange={(e) => {
                    setOrigin(e.target.value);
                    list();
                  }}
                >
                  <option value="">Semua sumber</option>
                  <option value="external">Eksternal</option>
                  <option value="catalog">Katalog</option>
                </select>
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
                    <EntryIcon row={r} />
                    <span>
                      <strong>{r.title}</strong>
                      <small>
                        {r.company}
                        {r.external ? " · Eksternal" : ""}
                      </small>
                      <Badge row={r} />
                    </span>
                    <ChevronRight />
                  </button>
                ))}
                {!matches.length && (
                  <div className="empty">
                    <p>
                      {origin || filter || query
                        ? "Tidak ada lamaran yang cocok."
                        : archive
                          ? "Arsip masih kosong."
                          : "Tidak ada lamaran aktif."}
                    </p>
                    {(origin || filter || query) && (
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
                  <Timeline
                    attach={(pins) => save({ type: "attachments", pins })}
                    manage={() => go("/dokumen")}
                    remind={() => go(`/notifikasi?buat=app:${selected.id}`)}
                    row={selected}
                    open={open}
                    edit={() => go(`/lamaran/${selected.id}/edit`)}
                  />
                ) : (
                  <section className="empty">
                    <p>
                      {id ? "Lamaran tidak ditemukan." : "Pilih lamaran untuk melihat riwayat."}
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
        </>
      )}
      {!!rows.length && (
        <button className="clearTab" type="button" onClick={() => open({ kind: "clear" })}>
          Hapus semua data lamaran {identity() ? "di akun ini" : "di tab ini"}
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
              export: "Cadangan data (Ekspor & Impor)",
              clear: "Hapus semua lamaran",
            }[editor.kind]
          }
          close={() => setEditor(null)}
        >
          <div className="panelbody edit">
            {editor.kind === "export" ? (
              <div className="backupPanel">
                <section>
                  <h3>Ekspor cadangan</h3>
                  <p>
                    {rows.length
                      ? `Unduh semua ${rows.length} lamaran, termasuk arsip, ke perangkat pribadimu.`
                      : "Belum ada lamaran untuk diekspor."}
                  </p>
                  <div className="backupBtns">
                    <button
                      type="button"
                      disabled={!rows.length}
                      onClick={() => download(rows, "csv")}
                    >
                      <Download aria-hidden="true" />
                      CSV · Ringkasan tanpa catatan
                    </button>
                    <button
                      type="button"
                      className="primary"
                      disabled={!rows.length}
                      onClick={() => download(rows, "json")}
                    >
                      <Download aria-hidden="true" />
                      JSON · Cadangan lengkap
                    </button>
                  </div>
                </section>
                <section className="backupImport">
                  <h3>Impor cadangan JSON</h3>
                  <p>
                    Pulihkan berkas JSON hasil ekspor Magangkuy ke daftar ini. Data diverifikasi
                    dulu sebelum disimpan.
                  </p>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    aria-label="Pilih berkas cadangan JSON"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      void readBackupFile(file);
                    }}
                  />
                  <button type="button" onClick={() => importRef.current?.click()}>
                    <Upload aria-hidden="true" />
                    Pilih berkas JSON
                  </button>
                  {backupError && <p role="alert">{backupError}</p>}
                  {pendingBackup && (
                    <div className="backupPreview">
                      <strong>
                        {pendingBackup.applications.length} lamaran siap diimpor
                        {pendingBackup.skipped ? ` (${pendingBackup.skipped} dilewati)` : ""}
                      </strong>
                      <p>
                        Pilih “Gabungkan” untuk menjaga data saat ini, atau “Ganti semua” untuk
                        menimpa data lama.
                      </p>
                      <div className="confirm">
                        <button type="button" onClick={() => applyBackup("replace")}>
                          Ganti semua
                        </button>
                        <button
                          type="button"
                          className="primary"
                          onClick={() => applyBackup("merge")}
                        >
                          Gabungkan
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            ) : editor.kind === "clear" ? (
              <>
                <p>
                  Semua {rows.length} lamaran, pengingat terkait, riwayat dan catatan{" "}
                  {identity() ? "di akun ini" : "di tab ini"}
                  akan dihapus. Tindakan ini tidak dapat dibatalkan.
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
                          : "Pindahkan ke arsip tanpa menarik lamaran. Pengingat terjadwal akan dibatalkan."}{" "}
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
                        {stage === "submitted"
                          ? "Pengingat pendaftaran akan berhenti. "
                          : stage && !transitions[stage].length
                            ? "Semua pengingat terjadwal untuk lamaran ini akan berhenti. "
                            : ""}
                        Perubahan hanya dicatat {identity() ? "di akun ini." : "di tab ini."} Tidak
                        ada pengiriman atau penarikan lamaran ke perusahaan.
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
