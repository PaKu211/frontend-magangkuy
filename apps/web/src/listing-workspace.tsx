import { type Content, content, type DraftChange, modes, states } from "@mk/contracts/partner";
import { useEffect, useRef, useState } from "react";
import { changeListing, listingWorkspace, PersonalClientError } from "./personal-client";

function Fields({ data }: { data?: Content }) {
  return (
    <>
      <label>
        Posisi
        <input required name="title" maxLength={140} defaultValue={data?.title} />
      </label>
      <label>
        Kota
        <input required name="city" maxLength={100} defaultValue={data?.city} />
      </label>
      <label>
        Sistem kerja
        <select name="mode" defaultValue={data?.mode}>
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label>
        Durasi (minggu)
        <input required name="weeks" type="number" min={1} max={52} defaultValue={data?.weeks} />
      </label>
      <label>
        Uang saku dan periode
        <input required name="pay" maxLength={100} defaultValue={data?.pay} />
      </label>
      <label>
        Deskripsi tugas
        <textarea required name="description" maxLength={2500} defaultValue={data?.description} />
      </label>
      <label>
        Persyaratan
        <textarea required name="requirements" maxLength={2000} defaultValue={data?.requirements} />
      </label>
      <label>
        Tanggal akhir pendaftaran (WIB)
        <input required type="date" name="deadline" defaultValue={data?.deadline} />
      </label>
    </>
  );
}

type Props = { userId: string; campus?: string; clear: () => void };
export default function ListingWorkspace({ userId, campus, clear }: Props) {
  const [page, setPage] = useState<Awaited<ReturnType<typeof listingWorkspace>> | null>(null);
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const pending = useRef<AbortController | null>(null);
  const retry = useRef(new Map<string, string>());
  useEffect(() => () => pending.current?.abort(), []);
  function key(payload: string) {
    const value = retry.current.get(payload) ?? crypto.randomUUID();
    retry.current.set(payload, value);
    return value;
  }
  async function run(op?: DraftChange, form?: HTMLFormElement) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    say("");
    let saved = false;
    try {
      if (op) {
        await changeListing(userId, op, controller.signal);
        if (controller.signal.aborted) return;
        saved = true;
        if ("key" in op)
          for (const [payload, id] of retry.current)
            if (id === op.key) retry.current.delete(payload);
        if (op.type === "create") form?.reset();
      }
      const data = await listingWorkspace(userId, campus, controller.signal);
      if (controller.signal.aborted) return;
      setPage(data);
      say(saved ? "Perubahan tercatat." : "Daftar diperbarui.");
    } catch (error) {
      if (controller.signal.aborted) return;
      const kind = error instanceof PersonalClientError ? error.kind : "service";
      if (kind === "session" || kind === "access") {
        clear();
        return;
      }
      if (saved) setPage(null);
      say(
        saved
          ? "Tersimpan. Muat ulang daftar untuk melihat hasilnya."
          : kind === "conflict"
            ? "Versi berubah, tenggat lewat, atau lamaran sudah masuk. Periksa kembali sebelum mengubah posisi."
            : "Layanan belum tersedia. Isian belum dikirim ulang.",
      );
    } finally {
      pending.current = null;
      wait(false);
    }
  }
  function save(form: HTMLFormElement, entry?: { id: string; version: number }) {
    const values = new FormData(form);
    const scope = values.get("scope");
    values.delete("scope");
    const input = content.safeParse({
      ...Object.fromEntries(values),
      weeks: Number(values.get("weeks")),
    });
    if (!input.success) {
      say("Periksa kelengkapan dan panjang isian.");
      return;
    }
    if (entry)
      return void run({ type: "edit", id: entry.id, version: entry.version, data: input.data });
    if (page?.type !== "drafts") return;
    const pair = page.scopes.find((s) => `${s.org}:${s.campus}` === scope);
    if (!pair) return;
    const { org, campus } = pair;
    void run(
      {
        type: "create",
        org,
        campus,
        data: input.data,
        key: key(JSON.stringify([org, campus, input.data])),
      },
      form,
    );
  }
  return (
    <section
      className="listingWorkspace"
      aria-label={campus ? "Moderasi lowongan" : "Penerbitan mitra"}
    >
      <h3>{campus ? "Tinjauan lowongan" : "Lowongan perusahaan"}</h3>
      <button type="button" disabled={busy} onClick={() => void run()}>
        {campus ? "Muat pengajuan lowongan" : "Kelola draf perusahaan"}
      </button>
      <p role="status">{message}</p>
      {page?.type === "drafts" && (
        <>
          {page.scopes.length ? (
            <details>
              <summary>Buat draf lowongan</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save(e.currentTarget);
                }}
              >
                <fieldset disabled={busy}>
                  <legend>Lowongan internal</legend>
                  <label>
                    Perusahaan dan kampus
                    <select name="scope" required>
                      <option value="">Pilih kemitraan</option>
                      {page.scopes.map((s) => (
                        <option key={`${s.org}:${s.campus}`} value={`${s.org}:${s.campus}`}>
                          {s.company} · {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Fields />
                  <button type="submit">Simpan draf</button>
                </fieldset>
              </form>
            </details>
          ) : (
            <p>Belum ada kemitraan terverifikasi.</p>
          )}
          {page.listings.map((item) => (
            <article key={`${item.id}:${item.version}`}>
              <h4>
                {item.title} · {states[item.state]}
              </h4>
              <p>
                {item.company} · {item.campusName}
              </p>
              {item.reason && <p>Alasan dikembalikan: {item.reason}</p>}
              {item.state !== "pending" && (
                <details>
                  <summary>Ubah isi</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      save(e.currentTarget, item);
                    }}
                  >
                    <fieldset disabled={busy}>
                      <legend>Versi {item.version}</legend>
                      <Fields data={item} />
                      {item.state === "published" && (
                        <label>
                          <input type="checkbox" required /> Kembalikan ke draf dan hentikan
                          tampilan publik sampai disetujui kembali. Posisi dengan pelamar tidak bisa
                          diubah.
                        </label>
                      )}
                      <button type="submit">Simpan perubahan</button>
                    </fieldset>
                  </form>
                </details>
              )}
              {(item.state === "draft" || item.state === "returned") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: "submit",
                      id: item.id,
                      version: item.version,
                      key: key(`${item.id}:${item.version}`),
                    })
                  }
                >
                  Ajukan versi tersimpan ke kampus
                </button>
              )}
            </article>
          ))}
        </>
      )}
      {page?.type === "reviews" && campus && (
        <>
          {!page.items.length && <p>Tidak ada pengajuan untuk ditinjau.</p>}
          {page.items.map((row) => (
            <article key={`${row.id}:${row.version}`}>
              <h4>
                {row.title} · {row.company}
              </h4>
              <p>
                {row.city} · {row.mode} · {row.weeks} minggu · {row.pay}
              </p>
              <p>{row.description}</p>
              <p>Syarat: {row.requirements}</p>
              <p>
                Tutup:{" "}
                {new Date(row.closesAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  const decision = fields.get("decision");
                  if (decision === "published" || decision === "returned")
                    void run({
                      type: "review",
                      campus,
                      id: row.id,
                      version: row.version,
                      decision,
                      reason: String(fields.get("reason")),
                    });
                }}
              >
                <fieldset disabled={busy}>
                  <legend>Keputusan versi {row.version}</legend>
                  <label>
                    Keputusan
                    <select required name="decision">
                      <option value="">Pilih keputusan</option>
                      <option value="returned">Kembalikan ke mitra</option>
                      <option value="published">Terbitkan</option>
                    </select>
                  </label>
                  <label>
                    Alasan keputusan
                    <textarea name="reason" required maxLength={600} />
                  </label>
                  <button type="submit">Simpan keputusan</button>
                </fieldset>
              </form>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
