import {
  extractListing,
  type Field,
  keys,
  labels,
  type Preview,
  publicLink,
} from "@mk/contracts/imports";
import type { Draft } from "@mk/contracts/tracker";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardPaste,
  FileText,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { Modal } from "./panels";
import "./import-panel.css";

const example = `Posisi: Product Design Intern
Perusahaan: Studio Karsa
Lokasi: Tangerang Selatan
Sistem kerja: Hybrid
Durasi: 4 bulan
Uang saku: Rp2.000.000/bulan
Batas pendaftaran: 25 Februari 2027
Daftar: https://example.org/magang/desain`;
const extra = ["city", "mode", "duration", "pay"] as const;
type Props = { draft: Draft; apply: (d: Draft) => void; close: () => void };
function Review({
  result,
  draft,
  apply,
  back,
}: {
  result: Preview;
  draft: Draft;
  apply: Props["apply"];
  back: () => void;
}) {
  const [fields, set] = useState(result.fields);
  const [picked, pick] = useState(
    () =>
      new Set(keys.filter((k) => result.fields[k] && (!(k in draft) || !draft[k as keyof Draft]))),
  );
  const [error, fail] = useState("");
  function toggle(k: Field, on: boolean) {
    const next = new Set(picked);
    if (on) next.add(k);
    else next.delete(k);
    pick(next);
    fail("");
  }
  function transfer() {
    const next = { ...draft };
    for (const k of ["title", "company", "deadline", "source"] as const) {
      const v = fields[k]?.trim();
      if (!picked.has(k) || !v) continue;
      if (k === "source" && !publicLink(v)) {
        fail("Gunakan tautan HTTPS publik tanpa token.");
        document.getElementById("imp-source")?.focus();
        return;
      }
      next[k] = v;
    }
    const notes = extra
      .filter((k) => picked.has(k) && fields[k]?.trim())
      .map((k) => `${labels[k]}: ${fields[k]?.trim()}`);
    next.note = [draft.note, ...notes].filter(Boolean).join("\n");
    if (next.note.length > 4000) {
      fail("Catatan terlalu panjang. Kurangi detail yang dipilih.");
      return;
    }
    apply(next);
  }
  return (
    <>
      <div className="panelbody reviewPane">
        <p>Periksa kutipan dan ubah nilai jika perlu. Hanya kolom yang dicentang akan dipakai.</p>
        {keys.map((k, i) => {
          const val = fields[k] ?? "";
          const warning = result.warnings[k];
          const old = k in draft ? draft[k as keyof Draft] : "";
          return (
            <div key={k}>
              {i === 4 && <h3>Tambahkan ke catatan pribadi</h3>}
              <div className="reviewLine">
                <div>
                  <label>
                    <input
                      type="checkbox"
                      checked={picked.has(k)}
                      disabled={!val.trim()}
                      aria-label={`Pakai ${labels[k]}`}
                      onChange={(e) => toggle(k, e.target.checked)}
                    />
                    {labels[k]}
                    {result.assisted.includes(k) && <span className="aiMark">AI lokal</span>}
                  </label>
                  <input
                    id={`imp-${k}`}
                    aria-label={`Hasil ${labels[k]}`}
                    type={k === "deadline" ? "date" : k === "source" ? "url" : "text"}
                    maxLength={k === "source" ? 2048 : 140}
                    placeholder="Isi manual jika perlu"
                    value={val}
                    onChange={(e) => {
                      set({ ...fields, [k]: e.target.value });
                      toggle(k, !!e.target.value.trim());
                    }}
                  />
                </div>
                <div className="proof">
                  {warning && <strong>{warning}</strong>}
                  {result.evidence[k] ? (
                    <q>{result.evidence[k]}</q>
                  ) : (
                    !warning && <span>Tidak ditemukan</span>
                  )}
                  {old && <span>Isian awal · {old}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="actions importActions">
        {error && <p role="alert">{error}</p>}
        <button type="button" onClick={back}>
          <ArrowLeft />
          Ubah teks
        </button>
        <button type="button" className="primary" disabled={!picked.size} onClick={transfer}>
          <Check />
          Pakai {picked.size} kolom
        </button>
      </div>
    </>
  );
}
export function ImportPanel({ draft, apply, close }: Props) {
  const [text, write] = useState("");
  const [assist, enable] = useState(false);
  const [result, show] = useState<Preview>();
  const [error, fail] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  function analyze() {
    try {
      show(extractListing(text, assist));
      fail("");
    } catch (e) {
      fail((e as Error).message);
      ref.current?.focus();
    }
  }
  return (
    <Modal
      key={result ? "review" : "paste"}
      title={result ? "Tinjau hasil impor" : "Impor teks lowongan"}
      close={close}
      wide={!!result}
    >
      {result ? (
        <Review draft={draft} apply={apply} result={result} back={() => show(undefined)} />
      ) : (
        <>
          <div className="panelbody pastePanel">
            <div className="pasteInfo">
              <LockKeyhole />
              <p>
                Gunakan teks lowongan publik tanpa data pribadi. Teks diproses di perangkat ini dan
                tidak disimpan.
              </p>
            </div>
            <div className="pasteTools">
              <label htmlFor="listingText">Teks lowongan</label>
              <button
                type="button"
                onClick={() => {
                  write(example);
                  fail("");
                  ref.current?.focus();
                }}
                disabled={!!text}
              >
                <FileText />
                Coba contoh
              </button>
            </div>
            <textarea
              ref={ref}
              id="listingText"
              value={text}
              onChange={(e) => {
                write(e.target.value);
                fail("");
              }}
              rows={8}
              placeholder="Tempel posisi, perusahaan, tenggat, dan tautan pendaftaran di sini…"
              aria-describedby="importLimit"
            />
            <div className="pasteTools">
              <button
                type="button"
                disabled={!text}
                onClick={() => {
                  write("");
                  fail("");
                  ref.current?.focus();
                }}
              >
                Kosongkan
              </button>
              <span id="importLimit">{text.length.toLocaleString("id-ID")} / 8.000 karakter</span>
            </div>
            <label className="modelChoice">
              <input type="checkbox" checked={assist} onChange={(e) => enable(e.target.checked)} />
              <span>
                <strong>
                  <Sparkles />
                  Bantu dengan AI lokal
                </strong>
                Kenali posisi dan perusahaan tanpa label. Hasil tetap perlu diperiksa.
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
          </div>
          <div className="actions importActions">
            <button type="button" onClick={close}>
              Isi manual
            </button>
            <button type="button" className="primary" onClick={analyze}>
              Tinjau hasil
              <ArrowRight />
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
export function ImportStart({ draft, apply }: Omit<Props, "close">) {
  const [open, toggle] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="importStart">
      <button
        type="button"
        aria-label="Impor teks lowongan"
        aria-haspopup="dialog"
        onClick={() => toggle(true)}
      >
        <ClipboardPaste />
        <span>
          <strong>Impor teks lowongan</strong>
          <span>
            {done
              ? "Isian diterapkan. Periksa sebelum menyimpan."
              : "Tempel pengumuman dan periksa hasilnya."}
          </span>
        </span>
        <ArrowRight />
      </button>
      {open && (
        <ImportPanel
          draft={draft}
          apply={(d) => {
            apply(d);
            toggle(false);
            setDone(true);
            requestAnimationFrame(() => document.getElementById("title")?.focus());
          }}
          close={() => toggle(false)}
        />
      )}
    </div>
  );
}
