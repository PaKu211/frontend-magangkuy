import { begin, type Kind, kinds, nextRevision, type Pin, pin } from "@mk/contracts/documents";
import { current, type Entry } from "@mk/contracts/tracker";
import { Download, Paperclip } from "lucide-react";
import { useState } from "react";
import { readDocs, saveDocs } from "./doc-store";
import { Modal } from "./panels";
import { download, inspectSample, samplePdf } from "./sample-pdf";

export function Attachments({
  row,
  save,
  manage,
}: {
  row: Entry;
  save: (pins: Pin[]) => boolean;
  manage: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [pins, set] = useState(row.attachments ?? []);
  const [error, fail] = useState("");
  if (row.external) return null;
  const ready = readDocs().filter((v) => v.state === "ready");
  const editable = !row.archived && current(row) === "preparing";
  if (!editable && !row.attachments?.length) return null;
  async function prepare() {
    setBusy(true);
    fail("");
    try {
      const rows = readDocs();
      const bytes = samplePdf("cv", nextRevision(rows, "cv"));
      const draft = begin(rows, "cv", bytes.length);
      const readyCv = await inspectSample(draft, bytes);
      const latest = readDocs();
      if (readyCv.state !== "ready" || nextRevision(latest, "cv") !== draft.revision) throw Error();
      saveDocs([readyCv, ...latest]);
      save([...(row.attachments ?? []), pin(readyCv)]);
    } catch {
      fail("CV belum terpasang. Periksa penyimpanan tab dan coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="docPins">
      <h3>
        <Paperclip />
        Lampiran contoh
      </h3>
      {row.attachments?.map((p) => (
        <button
          type="button"
          key={p.id}
          disabled={!ready.some((v) => v.id === p.id)}
          onClick={() => download(p.kind, p.revision)}
        >
          <Download />
          {kinds[p.kind]} · v{p.revision}
        </button>
      ))}
      {editable &&
        !row.attachments?.some((p) => p.kind === "cv") &&
        !ready.some((p) => p.kind === "cv") && (
          <div className="prepareCv">
            <p>
              Buat CV fiktif untuk posisi ini. Kamu bisa meninjau PDF sebelum mengubah tahap. Tidak
              ada berkas yang dikirim.
            </p>
            <button className="primary" type="button" disabled={busy} onClick={prepare}>
              Buat dan lampirkan CV contoh
            </button>
          </div>
        )}
      {!open && error && <p role="alert">{error}</p>}
      {editable && (
        <button
          type="button"
          onClick={() => {
            set(row.attachments ?? []);
            fail("");
            setOpen(true);
          }}
        >
          Pilih lampiran
        </button>
      )}
      {open && (
        <Modal title="Pilih lampiran" close={() => setOpen(false)}>
          <div className="panelbody edit">
            <p>Gunakan satu versi per jenis. Pilihan ini tidak dikirim ke perusahaan.</p>
            {(Object.keys(kinds) as Kind[]).map((k) => {
              const versions = ready.filter((v) => v.kind === k);
              if (!versions.length) return null;
              return (
                <label key={k}>
                  {kinds[k]}
                  <select
                    value={pins.find((p) => p.kind === k)?.id ?? ""}
                    onChange={(e) => {
                      const v = versions.find((v) => v.id === e.target.value);
                      const other = pins.filter((p) => p.kind !== k);
                      set(v ? [...other, pin(v)] : other);
                    }}
                  >
                    <option value="">Tanpa lampiran</option>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        Versi {v.revision}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            {!ready.length && <p>Belum ada PDF contoh yang siap.</p>}
            <button type="button" onClick={manage}>
              Kelola dokumen
            </button>
            {error && <p role="alert">{error}</p>}
            <div className="confirm">
              <button type="button" onClick={() => setOpen(false)}>
                Batal
              </button>
              <button
                type="button"
                className="primary"
                disabled={!ready.length && !row.attachments?.length}
                onClick={() => {
                  if (save(pins)) setOpen(false);
                  else fail("Lampiran belum tersimpan. Periksa versi dan penyimpanan tab.");
                }}
              >
                Simpan lampiran
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
