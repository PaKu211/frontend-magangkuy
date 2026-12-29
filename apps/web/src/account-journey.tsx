import { categories } from "@mk/contracts/campus";
import type { Job } from "@mk/contracts/catalog";
import { stages, transitions } from "@mk/contracts/tracker";
import { useRef, useState } from "react";
import AccountDashboard from "./account-dashboard";
import AccountReminders from "./account-reminders";
import { InternalApplication, InternalDecision } from "./internal-application";
import { catalogLink } from "./listing-route";
import {
  accountApplications,
  addPrivateNote,
  advanceExternal,
  applicationJournal,
  archiveApplication,
  internalDecision,
  internalSubmission,
  moreBookmarks,
  PersonalClientError,
  type readWorkspace,
  reportIssue,
  setBookmark,
  trackExternal,
} from "./personal-client";

type Props = {
  data: Awaited<ReturnType<typeof readWorkspace>>;
  selected: Job | undefined;
  signal: AbortSignal;
  invalidate: () => void;
};

export default function AccountJourney({ data, selected, signal, invalidate }: Props) {
  const userId = data.profile.data.id;
  const [saved, setSaved] = useState(data.bookmarks?.items ?? []);
  const [items, setItems] = useState(data.applications?.items ?? []);
  const [receipt, setReceipt] = useState<{ listing: string; id: string } | null>(null);
  const [archived, setArchived] = useState(false);
  const [cursor, setCursor] = useState(data.applications?.nextCursor ?? null);
  const [savedCursor, setSavedCursor] = useState(data.bookmarks?.nextCursor ?? null);
  const [journal, setJournal] = useState<Awaited<ReturnType<typeof applicationJournal>> | null>(
    null,
  );
  async function loadJournal(id: string) {
    const detail = await applicationJournal(userId, id, signal);
    if (!!detail.archivedAt !== archived) throw new PersonalClientError("conflict");
    setJournal(detail);
    setItems((rows) =>
      rows.map((row) =>
        row.id === id ? { ...row, version: detail.version, status: detail.status } : row,
      ),
    );
  }
  function loadPage(nextArchived: boolean, after: string | null) {
    void run("page", async () => {
      const page = await accountApplications(userId, nextArchived, after, signal);
      setArchived(nextArchived);
      setCursor(page.nextCursor);
      setJournal(null);
      setItems(
        after
          ? [...new Map([...items, ...page.items].map((row) => [row.id, row])).values()]
          : page.items,
      );
      return "Daftar lamaran diperbarui.";
    });
  }
  const [revision, refreshDashboard] = useState(0);
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const retries = useRef(new Map<string, string>());
  const [submitted, setSubmitted] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  async function run(action: string, work: (key: string) => Promise<string>) {
    if (pending.current || signal.aborted) return;
    pending.current = true;
    setBusy(true);
    say("");
    // A retry after a lost response must replay the same operation.
    const key = retries.current.get(action) ?? crypto.randomUUID();
    if (/^(apply|create|note|stage):/.test(action)) retries.current.set(action, key);
    try {
      const result = await work(key);
      retries.current.delete(action);
      if (/^(apply:|create:|stage:|bookmark$|archive$)/.test(action))
        refreshDashboard((n) => n + 1);
      say(result);
    } catch (error) {
      if (signal.aborted) return;
      const kind = error instanceof PersonalClientError ? error.kind : "service";
      if (kind === "session" || kind === "access") return invalidate();
      if (kind === "conflict" && action.startsWith("create:")) {
        setDuplicate(true);
        say("Posisi serupa sudah tercatat. Periksa daftar sebelum menyimpan lagi.");
      } else if (kind === "conflict" && action === "report")
        say("Laporan untuk lowongan ini sudah tercatat.");
      else
        say(
          kind === "conflict"
            ? "Data berubah atau tindakan sudah tercatat. Perbarui ringkasan sebelum melanjutkan."
            : kind === "invalid"
              ? "Periksa isian atau perbarui ringkasan."
              : "Perubahan belum terkonfirmasi. Coba lagi.",
        );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function bookmark(job: (typeof saved)[number], save: boolean) {
    void run("bookmark", async () => {
      await setBookmark(userId, job.id, save, signal);
      setSaved((current) => {
        const rest = current.filter((x) => x.id !== job.id);
        return save ? [job, ...rest] : rest;
      });
      return save ? "Lowongan tersimpan di akun." : "Lowongan dilepas dari akun.";
    });
  }
  return (
    <>
      {!archived && data.applications && (
        <AccountDashboard key={revision} userId={userId} signal={signal} invalidate={invalidate} />
      )}
      {!archived && (data.applications || data.bookmarks) && (
        <AccountReminders
          userId={userId}
          signal={signal}
          invalidate={invalidate}
          items={items}
          saved={saved}
          revision={revision}
        />
      )}
      {!archived &&
        selected?.live?.channel === "internal" &&
        import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true" &&
        (receipt?.listing === selected.id ? (
          <p role="status">Lamaran uji diterima. Nomor tanda terima: {receipt.id}</p>
        ) : (
          <InternalApplication
            key={`${selected.id}:${selected.live.version}`}
            data={data}
            job={selected}
            busy={busy}
            submit={(files) => {
              const version = selected.live?.version;
              if (!version) return;
              void run(`apply:${selected.id}:${version}:${files.join(":")}`, async (key) => {
                const result = await internalSubmission(
                  data.profile,
                  selected.id,
                  version,
                  files,
                  true,
                  key,
                  signal,
                );
                setReceipt({ listing: selected.id, id: result.id });
                setItems((rows) => [
                  {
                    ...result,
                    status: "submitted",
                    kind: "internal",
                    title: selected.title,
                    company: selected.company,
                  },
                  ...rows.filter((row) => row.id !== result.id),
                ]);
                return "Pengajuan tercatat di akun.";
              });
            }}
          />
        ))}
      {selected && import.meta.env.VITE_CAMPUS_REPORTS_ENABLED === "true" && (
        <details key={selected.id}>
          <summary>Laporkan lowongan {selected.title}</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const input = Object.fromEntries(new FormData(form));
              void run("report", async () => {
                const number = await reportIssue(userId, selected.id, input, signal);
                form.reset();
                return `Laporan diterima. Nomor: ${number}`;
              });
            }}
          >
            <p>
              Laporan ditinjau kampus, bukan perusahaan. Jangan cantumkan nama, nomor telepon, atau
              data sensitif.
            </p>
            <label>
              Kategori laporan
              <select name="category" required disabled={busy}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Keterangan laporan
              <textarea name="details" required maxLength={1000} disabled={busy} />
            </label>
            <button type="submit" disabled={busy}>
              Kirim laporan ke kampus
            </button>
          </form>
        </details>
      )}
      <h3>Lowongan tersimpan</h3>
      {!data.bookmarks ? (
        <p>Layanan simpanan belum tersedia.</p>
      ) : (
        <>
          {selected && !saved.some((x) => x.id === selected.id) && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                bookmark(
                  { id: selected.id, title: selected.title, company: selected.company },
                  true,
                )
              }
            >
              Simpan {selected.title} ke akun
            </button>
          )}
          {!saved.length && <p>Belum ada lowongan tersimpan di akun.</p>}
          <ul className="workspaceApplications">
            {saved.map((job) => (
              <li key={job.id}>
                {job.title ? (
                  <a href={catalogLink(job.id)}>
                    {job.title} · {job.company}
                  </a>
                ) : (
                  <span>Lowongan tidak tersedia</span>
                )}
                <button type="button" disabled={busy} onClick={() => bookmark(job, false)}>
                  Lepas dari akun
                </button>
              </li>
            ))}
          </ul>
          {savedCursor && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run("more-saved", async () => {
                  const page = await moreBookmarks(userId, savedCursor, signal);
                  setSaved([
                    ...new Map([...saved, ...page.items].map((job) => [job.id, job])).values(),
                  ]);
                  setSavedCursor(page.nextCursor);
                  return "Simpanan berikutnya dimuat.";
                })
              }
            >
              Muat simpanan berikutnya
            </button>
          )}
          <a href="/jelajah">Pilih lowongan di katalog</a>
        </>
      )}
      <h3>{archived ? "Arsip lamaran" : "Lamaran aktif"}</h3>
      {!data.applications ? (
        <p>Layanan lamaran belum tersedia. Data profil tetap dapat digunakan.</p>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={() => loadPage(!archived, null)}>
            {archived ? "Kembali ke lamaran aktif" : "Buka arsip"}
          </button>
          {!items.length && (
            <p>{archived ? "Arsip masih kosong." : "Belum ada lamaran di akun ini."}</p>
          )}
          <ul className="workspaceApplications">
            {items.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>
                  {item.company} · {item.kind === "external" ? "Eksternal" : "Internal"}
                </span>
                <b>{stages[item.status]}</b>
                {!archived &&
                  item.kind === "internal" &&
                  import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true" && (
                    <InternalDecision
                      key={item.version}
                      stage={item.status}
                      student
                      label={item.title}
                      busy={busy}
                      decide={(next) =>
                        void run(`stage:${item.id}:${item.version}:${next}`, async (key) => {
                          const updated = await internalDecision(
                            userId,
                            item.id,
                            item.version,
                            next,
                            key,
                            signal,
                          );
                          setJournal(null);
                          setItems((rows) =>
                            rows.map((row) => (row.id === item.id ? { ...row, ...updated } : row)),
                          );
                          return "Keputusan tercatat.";
                        })
                      }
                    />
                  )}
                {!archived && item.kind === "external" && transitions[item.status].length > 0 && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const next = String(new FormData(e.currentTarget).get("stage"));
                      void run(`stage:${item.id}:${item.version}:${next}`, async (key) => {
                        const update = await advanceExternal(
                          userId,
                          item.id,
                          item.version,
                          next,
                          key,
                          signal,
                        );
                        if (journal?.id === item.id) setJournal(null);
                        setItems(
                          items.map((row) => (row.id === item.id ? { ...row, ...update } : row)),
                        );
                        return "Tahap diperbarui di akun.";
                      });
                    }}
                  >
                    <label>
                      Tahap baru untuk {item.title}
                      <select
                        name="stage"
                        required
                        disabled={busy}
                        key={item.version}
                        defaultValue=""
                      >
                        <option value="">Pilih tahap</option>
                        {transitions[item.status].map((stage) => (
                          <option key={stage} value={stage}>
                            {stages[stage]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button disabled={busy} type="submit">
                      Catat tahap sekarang
                    </button>
                  </form>
                )}
                <button
                  type="button"
                  disabled={busy}
                  aria-expanded={journal?.id === item.id}
                  onClick={() => {
                    if (journal?.id === item.id) setJournal(null);
                    else
                      void run("journal", async () => {
                        await loadJournal(item.id);
                        return "";
                      });
                  }}
                >
                  Riwayat dan catatan · {item.title}
                </button>
                {journal?.id === item.id && (
                  <>
                    <ol>
                      {journal.events.map((event) => (
                        <li key={event.seq}>
                          {stages[event.toStatus]} ·{" "}
                          {{ self: "Saya", partner: "Mitra", system: "Sistem" }[event.origin]} ·{" "}
                          {new Date(event.occurredAt).toLocaleString("id-ID", {
                            timeZone: data.profile.data.timezone,
                          })}{" "}
                          ({data.profile.data.timezone})
                        </li>
                      ))}
                    </ol>
                    <strong>Catatan pribadi</strong>
                    {journal.notes.map((note) => (
                      <p key={note.id}>{note.body}</p>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const body = String(new FormData(form).get("body"));
                        void run(`note:${item.id}:${body}`, async (key) => {
                          await addPrivateNote(userId, item.id, body, key, signal);
                          await loadJournal(item.id);
                          form.reset();
                          return "Catatan pribadi tersimpan.";
                        });
                      }}
                    >
                      <label>
                        Tambah catatan pribadi
                        <textarea name="body" required maxLength={4000} disabled={busy} />
                      </label>
                      <button disabled={busy} type="submit">
                        Simpan catatan
                      </button>
                    </form>
                    <p>Mengarsipkan tidak menarik lamaran atau mengubah statusnya.</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run("archive", async () => {
                          await archiveApplication(
                            userId,
                            item.id,
                            journal.version,
                            !archived,
                            signal,
                          );
                          setItems(items.filter((x) => x.id !== item.id));
                          setJournal(null);
                          return archived ? "Lamaran dipulihkan." : "Lamaran diarsipkan.";
                        })
                      }
                    >
                      {archived ? "Pulihkan lamaran" : "Arsipkan lamaran"}
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          {cursor && (
            <button type="button" disabled={busy} onClick={() => loadPage(archived, cursor)}>
              Muat lamaran berikutnya
            </button>
          )}
          {import.meta.env.MODE !== "account" && (
            <a href="/akun/mahasiswa">Lihat semua lamaran akun</a>
          )}
          {!archived && (
            <>
              <h3 id="catat-akun">Catat lamaran eksternal</h3>
              <p>Catatan pribadi, bukan pengiriman ke perusahaan.</p>
              <form
                onChange={() => setDuplicate(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const values = new FormData(form);
                  const input = {
                    title: values.get("title"),
                    company: values.get("company"),
                    status: submitted ? "submitted" : "preparing",
                    ...(submitted ? { submittedAt: `${values.get("sent")}:00+07:00` } : {}),
                    ...(values.get("deadline")
                      ? { closesAt: `${values.get("deadline")}:00+07:00` }
                      : {}),
                    sourceUrl: values.get("url") || null,
                    confirmDuplicate: duplicate,
                  };
                  void run(`create:${JSON.stringify(input)}`, async (key) => {
                    const row = await trackExternal(userId, input, key, signal);
                    setItems([row, ...items.filter((item) => item.id !== row.id)]);
                    form.reset();
                    setSubmitted(false);
                    setDuplicate(false);
                    return "Lamaran dicatat di akun.";
                  });
                }}
              >
                <label>
                  Posisi
                  <input name="title" required maxLength={140} disabled={busy} />
                </label>
                <label>
                  Perusahaan
                  <input name="company" required maxLength={140} disabled={busy} />
                </label>
                <label>
                  Tenggat WIB (opsional)
                  <input type="datetime-local" name="deadline" disabled={busy} />
                </label>
                <label>
                  Tautan lowongan (opsional)
                  <input
                    type="url"
                    name="url"
                    placeholder="https://"
                    maxLength={2048}
                    disabled={busy}
                  />
                </label>
                <label>
                  Tahap awal
                  <select
                    value={submitted ? "submitted" : "preparing"}
                    disabled={busy}
                    onChange={(e) => setSubmitted(e.target.value === "submitted")}
                  >
                    <option value="preparing">Persiapan</option>
                    <option value="submitted">Sudah dilamar</option>
                  </select>
                </label>
                {submitted && (
                  <label>
                    Waktu kirim (WIB)
                    <input type="datetime-local" required name="sent" disabled={busy} />
                  </label>
                )}
                <button type="submit" disabled={busy}>
                  {duplicate ? "Tetap catat sebagai lamaran baru" : "Catat di akun"}
                </button>
              </form>
            </>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </>
  );
}
