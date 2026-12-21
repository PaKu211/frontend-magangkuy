import { type CampusWorkspace, categories, reportListing } from "@mk/contracts/campus";
import { Denied } from "@mk/contracts/partner";
import { useState } from "react";
import { Modal } from "./panels";
import { actor, saveCampus } from "./partner-store";

export function ReportForm({
  w,
  update,
}: {
  w: CampusWorkspace;
  update: (w: CampusWorkspace) => void;
}) {
  const [open, set] = useState(false);
  const [error, fail] = useState("");
  const me = actor(true);
  const mine = w.reports?.filter((r) => r.reporter === me.id && r.campus === me.campus) ?? [];
  const items = w.positions.filter(
    (p) =>
      p.state === "published" &&
      w.orgs.some((o) => o.id === p.org && o.campus === me.campus && o.status === "verified") &&
      !mine.some((r) => r.listing === p.id),
  );
  return (
    <>
      {items.length > 0 && (
        <button
          type="button"
          onClick={() => {
            fail("");
            set(true);
          }}
        >
          Laporkan lowongan
        </button>
      )}
      <div role="status">
        {mine.map((r) => (
          <p className="ptNotice" key={r.id} style={{ overflowWrap: "anywhere" }}>
            Pengaduan {r.state === "open" ? "diterima" : "selesai"} ·{" "}
            {w.positions.find((p) => p.id === r.listing)?.title} · No. {r.id}
          </p>
        ))}
      </div>
      {open && (
        <Modal title="Laporkan lowongan" close={() => set(false)}>
          <form
            className="ptForm"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              try {
                update(
                  saveCampus((current) =>
                    reportListing(
                      current,
                      me,
                      String(data.get("listing")),
                      String(data.get("category")),
                      String(data.get("details")),
                    ),
                  ),
                );
                set(false);
              } catch (err) {
                fail(err instanceof Denied ? err.message : "Pengaduan gagal disimpan.");
              }
            }}
          >
            <div className="panelbody">
              <label>
                Lowongan
                <select name="listing">
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Kategori
                <select name="category">
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Keterangan
                <textarea required name="details" maxLength={1000} />
              </label>
              <p>
                Gunakan data contoh tanpa identitas pribadi. Hanya moderator kampus yang meninjau
                pengaduan.
              </p>
              {error && <p role="alert">{error}</p>}
            </div>
            <div className="actions">
              <button type="submit" className="primary">
                Kirim pengaduan
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
