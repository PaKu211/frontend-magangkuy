import {
  begin,
  type Kind,
  kinds,
  nextRevision,
  purge,
  type Version,
  validateMeta,
} from "@mk/contracts/documents";
import {
  AlertCircle,
  ArrowUpFromLine,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileText,
  FolderOpen,
  History,
  Layers,
  LockKeyhole,
  Mail,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { readDocs, saveDocs } from "./doc-store";
import { date, Modal } from "./panels";
import { download, inspectSample, sampleCopy, samplePdf } from "./sample-pdf";
import { readEntries } from "./tab-store";
import "./documents.css";

const icons = { cv: FileText, portfolio: Layers, transcript: BookOpen, letter: Mail };
const categories = Object.keys(kinds) as Kind[];
function Glyph({ kind }: { kind: Kind }) {
  const Icon = icons[kind];
  return (
    <span className={`docGlyph ${kind}`}>
      <Icon />
    </span>
  );
}
function size(n: number) {
  return n < 1024 ? `${n} byte` : `${(n / 1024).toFixed(1)} KiB`;
}
function PdfPreview({
  version,
  isLatest,
  linkedCount,
  close,
}: {
  version: Version;
  isLatest: boolean;
  linkedCount: number;
  close: () => void;
}) {
  const [mode, setMode] = useState<"sheet" | "pdf">("sheet");
  const [blobUrl, setBlobUrl] = useState<string>("");
  useEffect(() => {
    const url = URL.createObjectURL(
      new Blob([samplePdf(version.kind, version.revision)], { type: "application/pdf" }),
    );
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [version.kind, version.revision]);
  return (
    <Modal title={`Pratinjau ${kinds[version.kind]} · v${version.revision}`} close={close} wide>
      <div className="panelbody pdfPreviewBody">
        <div className="pdfPreviewMeta">
          <div className="pdfPreviewTags">
            <span className="versionBadge">v{version.revision}</span>
            {isLatest && <span className="versionLatest">Terbaru</span>}
            <span className="docReady">
              <CheckCircle2 aria-hidden="true" />
              Siap
            </span>
          </div>
          <small>
            contoh-{version.kind}-v{version.revision}.pdf · {size(version.size)} ·{" "}
            {date(version.created)}
            {linkedCount > 0 ? ` · Dipakai di ${linkedCount} lamaran` : ""}
          </small>
        </div>
        <fieldset className="pdfModeSwitch" aria-label="Mode pratinjau">
          <button type="button" aria-pressed={mode === "sheet"} onClick={() => setMode("sheet")}>
            Ringkasan dokumen
          </button>
          <button type="button" aria-pressed={mode === "pdf"} onClick={() => setMode("pdf")}>
            Tampilan PDF asli
          </button>
        </fieldset>
        {mode === "sheet" ? (
          <section className="pdfSheet" aria-label="Pratinjau halaman dokumen">
            <div className="pdfSheetBanner">
              <span>magangkuy / SIMULASI</span>
              <strong>
                {kinds[version.kind]} / v{version.revision}
              </strong>
            </div>
            <div className="pdfSheetContent">
              {sampleCopy(version.kind).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            <div className="pdfSheetFoot">DOKUMEN CONTOH / TIDAK UNTUK DIKIRIM</div>
          </section>
        ) : (
          <div className="pdfFrameWrap">
            {blobUrl ? (
              <iframe
                title={`PDF ${kinds[version.kind]} versi ${version.revision}`}
                src={blobUrl}
              />
            ) : (
              <p role="status">Menyiapkan pratinjau PDF…</p>
            )}
          </div>
        )}
        <div className="confirm">
          <button type="button" onClick={close}>
            Tutup
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => download(version.kind, version.revision)}
          >
            <Download aria-hidden="true" />
            Unduh PDF
          </button>
        </div>
      </div>
    </Modal>
  );
}
function Upload({
  rows,
  kind,
  close,
  done,
}: {
  rows: Version[];
  kind: Kind;
  close: () => void;
  done: (versions: Version[]) => void;
}) {
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const revision = nextRevision(rows, kind);
  async function add(file: File) {
    if (busy) return;
    setBusy(true);
    fail("");
    setName("");
    try {
      validateMeta(file.size, file.type);
      if (!/\.pdf$/i.test(file.name)) throw Error("Pilih berkas dengan ekstensi .pdf.");
      const v = begin(rows, kind, file.size);
      setName(`${file.name} · ${size(v.size)}`);
      const data = new Uint8Array(await file.arrayBuffer());
      const result = await inspectSample(v, data);
      if (result.state !== "ready")
        throw Error("Berkas diblokir. Pilih PDF contoh untuk jenis dan versi ini.");
      const latest = readDocs();
      if (nextRevision(latest, kind) !== revision)
        throw Error("Versi telah berubah. Buka ulang formulir.");
      done(saveDocs([result, ...latest]));
    } catch (e) {
      fail((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={`Tambah ${kinds[kind]} · v${revision}`}
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="panelbody docUpload">
        <p>Hanya PDF contoh Magangkuy yang diterima. Jangan pilih dokumen pribadi.</p>
        <div className="dropDoc">
          <Glyph kind={kind} />
          <strong>
            contoh-{kind}-v{revision}.pdf
          </strong>
          <small>PDF · Maksimal 5 MiB per versi</small>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() =>
              add(
                new File([samplePdf(kind, revision)], `contoh-${kind}-v${revision}.pdf`, {
                  type: "application/pdf",
                }),
              )
            }
          >
            <Plus />
            Gunakan PDF contoh
          </button>
          <button type="button" onClick={() => download(kind, revision)}>
            <Download />
            Unduh contoh
          </button>
        </div>
        <label>
          Atau pilih kembali PDF contoh yang diunduh
          <span className="pickSample">
            <ArrowUpFromLine />
            Pilih PDF contoh
          </span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void add(file);
            }}
          />
        </label>
        {busy && <p role="status">Karantina · Memeriksa isi {name}</p>}
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={close}>
          Batal
        </button>
      </div>
    </Modal>
  );
}
export default function Documents({ go }: { go: (path: string) => void }) {
  const [rows, setRows] = useState(readDocs);
  const [selected, select] = useState<Kind>("cv");
  const [upload, show] = useState(false);
  const [preview, setPreview] = useState<Version>();
  const [remove, ask] = useState<Version>();
  const [message, say] = useState("");
  const [error, fail] = useState("");
  const versions = rows.filter((v) => v.kind === selected && v.state !== "purged");
  const latest = versions.find((v) => v.state === "ready");
  const entries = readEntries();
  const used = new Set(entries.flatMap((r) => r.attachments?.map((a) => a.id) ?? []));
  const total = categories.filter((k) =>
    rows.some((v) => v.kind === k && v.state === "ready"),
  ).length;
  const open = () => {
    say("");
    fail("");
    show(true);
  };
  return (
    <main className="wrap docsPage">
      <div className="docsTitle">
        <div>
          <h1>Dokumen saya</h1>
          <p>Kelola versi PDF untuk persiapan lamaran.</p>
        </div>
        <button type="button" className="primary" onClick={open}>
          <ArrowUpFromLine />
          Tambah {kinds[selected]}
        </button>
      </div>
      <div className="docHint">
        <LockKeyhole />
        <p>
          <strong>Mode simulasi.</strong> Hanya data versi contoh yang disimpan di tab ini. Tidak
          ada berkas yang dikirim.
        </p>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <div className="docLayout">
        <section className="docBox">
          <h2>
            <FolderOpen />
            Jenis dokumen <small>{total}/4</small>
          </h2>
          <div className="docChoices">
            {categories.map((k) => {
              const ready = rows.find((v) => v.kind === k && v.state === "ready");
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === selected}
                  onClick={() => {
                    select(k);
                    say("");
                  }}
                >
                  <Glyph kind={k} />
                  <span>
                    {kinds[k]}
                    <small>{ready ? `Versi ${ready.revision} · Siap` : "Belum ada"}</small>
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        </section>
        <section className="docBox" aria-label="Riwayat dokumen">
          <div className="docHeading">
            <h2>
              <History />
              {kinds[selected]}
            </h2>
            {latest && (
              <button type="button" onClick={open}>
                <Plus />
                Versi baru
              </button>
            )}
          </div>
          {!versions.length ? (
            <div className="docEmpty">
              <Glyph kind={selected} />
              <h3>Belum ada {kinds[selected]}</h3>
              <p>Tambahkan PDF contoh untuk mencoba riwayat versi dan lampiran.</p>
              <button type="button" onClick={open}>
                <Plus />
                Tambah versi pertama
              </button>
            </div>
          ) : (
            versions.map((v) => {
              const linked = entries.filter((r) => r.attachments?.some((a) => a.id === v.id));
              return (
                <div key={v.id} className="docVersion">
                  <div className="docHeading">
                    <div className="versionTitleRow">
                      <span className="versionBadge">v{v.revision}</span>
                      <strong>
                        {kinds[v.kind]} · Versi {v.revision}
                      </strong>
                      {latest === v && <span className="versionLatest">Terbaru</span>}
                      {linked.length > 0 && (
                        <span className="versionUsed">{linked.length} lamaran</span>
                      )}
                    </div>
                    {v.state === "ready" ? (
                      <span className="docReady">
                        <CheckCircle2 />
                        Siap
                      </span>
                    ) : (
                      <span className="docBlocked">
                        <AlertCircle />
                        Diblokir
                      </span>
                    )}
                  </div>
                  <p>
                    contoh-{v.kind}-v{v.revision}.pdf · {size(v.size)} · Diunggah {date(v.created)}
                  </p>
                  {linked.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      className="docRef"
                      onClick={() => go(`/lamaran/${r.id}`)}
                    >
                      Terlampir · {r.title} <ChevronRight />
                    </button>
                  ))}
                  <div className="docTools">
                    {v.state === "ready" && (
                      <>
                        <button type="button" onClick={() => setPreview(v)}>
                          <Eye aria-hidden="true" />
                          Pratinjau PDF
                        </button>
                        <button type="button" onClick={() => download(v.kind, v.revision)}>
                          <Download />
                          Unduh PDF
                        </button>
                      </>
                    )}
                    {!linked.length && (
                      <button
                        type="button"
                        aria-label={`Hapus versi ${v.revision}`}
                        onClick={() => {
                          fail("");
                          ask(v);
                        }}
                      >
                        <Trash2 />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <p className="docFoot">
            Versi baru tidak mengganti lampiran lama. Pilih versi dari detail lamaran katalog pada
            tahap Persiapan.
          </p>
        </section>
      </div>
      {upload && (
        <Upload
          kind={selected}
          rows={rows}
          close={() => show(false)}
          done={(next) => {
            setRows(next);
            show(false);
            say(`${kinds[selected]} siap digunakan dalam simulasi.`);
          }}
        />
      )}
      {preview && (
        <PdfPreview
          version={preview}
          isLatest={latest?.id === preview.id}
          linkedCount={
            entries.filter((r) => r.attachments?.some((a) => a.id === preview.id)).length
          }
          close={() => setPreview(undefined)}
        />
      )}
      {remove && (
        <Modal title="Hapus versi ini?" close={() => ask(undefined)}>
          <div className="panelbody edit">
            <p>
              {kinds[selected]} versi {remove.revision} akan dihapus dari tab ini. Salinan yang
              sudah diunduh tetap ada.
            </p>
            <div className="confirm">
              <button type="button" onClick={() => ask(undefined)}>
                Batal
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  try {
                    setRows(saveDocs(rows.map((v) => (v.id === remove.id ? purge(v, used) : v))));
                    ask(undefined);
                    say("Versi dihapus.");
                  } catch (e) {
                    fail((e as Error).message);
                  }
                }}
              >
                Hapus versi
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </main>
  );
}
