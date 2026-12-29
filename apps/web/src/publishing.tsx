import { announcementList, httpsUrl, publication, roleLabels } from "@mk/contracts/publishing";
import { useEffect, useRef, useState } from "react";
import {
  PersonalClientError,
  publishCampus,
  readPublishing,
  sessionChanged,
} from "./personal-client";
import "./publishing.css";

type Context = Awaited<ReturnType<typeof readPublishing>>;
const messages = {
  session: "Sesi berubah atau berakhir. Masuk kembali lalu muat ulang halaman.",
  access:
    "Akses ditolak. Periksa peran, keanggotaan kampus, dan verifikasi MFA dalam 10 menit terakhir.",
  conflict: "Data berubah. Muat ulang sebelum melanjutkan.",
  service: "Layanan belum tersedia. Isian tetap disimpan di halaman ini; coba lagi.",
  invalid: "Respons atau isian tidak valid. Periksa kembali data.",
};

type Source = { title: string; sourceUrl: string };
function SourceImport() {
  const [rows, setRows] = useState<Source[]>([]);
  const [notice, say] = useState("");
  const latest = useRef(0);
  return (
    <details>
      <summary>Impor kandidat Keenable (opsional)</summary>
      <p>
        Periksa situs resmi mitra dan tenggat sebelum menerbitkan. Pilihan mengisi judul dan tautan
        yang masih kosong.
      </p>
      <label>
        Berkas JSON kandidat
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const seq = ++latest.current;
            const file = e.currentTarget.files?.[0];
            setRows([]);
            say("");
            if (!file) return;
            try {
              if (file.size > 65536) throw Error();
              const data: unknown = JSON.parse(await file.text());
              if (latest.current !== seq) return;
              if (
                !Array.isArray(data) ||
                data.length > 5 ||
                data.some(
                  (r) =>
                    typeof r?.title !== "string" ||
                    !r.title.trim() ||
                    r.title.length > 140 ||
                    !httpsUrl.safeParse(r.sourceUrl).success,
                )
              )
                throw Error();
              setRows(data);
              if (!data.length) say("Tidak ada kandidat. Isi secara manual.");
            } catch {
              if (latest.current === seq)
                say("Berkas tidak valid. Gunakan JSON Keenable hingga 64 KiB.");
            }
          }}
        />
      </label>
      <ul>
        {rows.map((row) => (
          <li key={row.sourceUrl}>
            <p>
              {row.title} · {row.sourceUrl}
            </p>
            <button
              type="button"
              onClick={(e) => {
                const form = e.currentTarget.form;
                const title = form?.elements.namedItem("title");
                const url = form?.elements.namedItem("sourceUrl");
                if (!(title instanceof HTMLInputElement && url instanceof HTMLInputElement)) return;
                if (title.value || url.value) {
                  say("Kosongkan judul dan tautan sebelum memilih kandidat.");
                  return;
                }
                title.value = row.title;
                url.value = row.sourceUrl;
                say("Kandidat disalin ke formulir. Periksa kembali sebelum terbit.");
                title.focus();
              }}
            >
              Pilih {row.title}
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite">{notice}</p>
    </details>
  );
}

function PublishForm({
  context,
  signal,
  refresh,
}: {
  context: Context;
  signal: AbortSignal;
  refresh: () => void;
}) {
  const [campus, selectCampus] = useState(context.campuses[0]?.id ?? "");
  const [kind, selectKind] = useState<"announcement" | "listing" | "company">("announcement");
  const [error, fail] = useState("");
  const [notice, say] = useState("");
  const [busy, wait] = useState(false);
  const [formVersion, resetFields] = useState(0);
  const receipt = useRef<{ body: string; key: string } | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const companies = context.campuses.find((c) => c.id === campus)?.companies ?? [];
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  return (
    <form
      className="publishingForm"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || signal.aborted) return;
        const form = event.currentTarget;
        const fields = Object.fromEntries(new FormData(form));
        const deadline = new Date(`${fields.closesAt}:00+07:00`);
        const data = publication.safeParse(
          kind === "listing"
            ? {
                ...fields,
                kind,
                closesAt: Number.isFinite(deadline.getTime()) ? deadline.toISOString() : "",
              }
            : { ...fields, kind },
        );
        fail("");
        say("");
        if (!data.success) {
          fail("Periksa semua isian. Gunakan tautan HTTPS tanpa username atau kata sandi.");
          return;
        }
        const body = JSON.stringify({ campus, input: data.data });
        if (receipt.current?.body !== body) receipt.current = { body, key: crypto.randomUUID() };
        wait(true);
        try {
          await publishCampus(context.userId, campus, data.data, receipt.current.key, signal);
          if (signal.aborted) return;
          receipt.current = null;
          resetFields((value) => value + 1);
          say(
            kind === "company"
              ? "Mitra berhasil didaftarkan tanpa akun. Muat ulang untuk memilih mitra ini pada lowongan."
              : "Publikasi berhasil diterbitkan.",
          );
        } catch (e) {
          if (!signal.aborted)
            fail(e instanceof PersonalClientError ? messages[e.kind] : messages.service);
        } finally {
          if (!signal.aborted) wait(false);
        }
      }}
    >
      <h2>Terbitkan informasi kampus</h2>
      <p>Pengumuman dan lowongan akan terlihat oleh publik. Mitra tidak perlu membuat akun.</p>
      {error && (
        <p role="alert" tabIndex={-1} ref={errorRef}>
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <fieldset disabled={busy}>
        <legend>Tujuan publikasi</legend>
        <label>
          Kampus
          <select
            value={campus}
            onChange={(e) => {
              selectCampus(e.target.value);
              say("");
            }}
          >
            {context.campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Jenis
          <select
            value={kind}
            onChange={(e) => {
              selectKind(e.target.value as typeof kind);
              fail("");
              say("");
            }}
          >
            <option value="announcement">Pengumuman</option>
            <option value="listing">Lowongan magang</option>
            <option value="company">Daftarkan mitra tanpa akun</option>
          </select>
        </label>
        <div key={`${kind}:${campus}:${formVersion}`} className="publishingFields">
          {kind === "listing" && <SourceImport />}
          {kind === "company" ? (
            <label>
              Nama perusahaan
              <input name="name" required maxLength={140} />
            </label>
          ) : (
            <label>
              Judul
              <input name="title" required maxLength={140} />
            </label>
          )}
          {kind === "announcement" && (
            <label>
              Isi pengumuman
              <textarea name="body" required maxLength={4000} rows={7} />
            </label>
          )}
          {kind === "listing" && (
            <>
              <label>
                Mitra
                <select name="companyId" required defaultValue="">
                  <option value="" disabled>
                    Pilih mitra terverifikasi
                  </option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {!companies.length && <p>Daftarkan mitra terlebih dahulu, lalu muat ulang daftar.</p>}
              <label>
                Deskripsi tugas
                <textarea name="description" required maxLength={4000} rows={4} />
              </label>
              <label>
                Persyaratan
                <textarea name="requirements" required maxLength={4000} rows={4} />
              </label>
              <label>
                Kota
                <input name="city" required maxLength={140} />
              </label>
              <label>
                Sistem kerja
                <select name="mode">
                  <option value="onsite">Onsite</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                </select>
              </label>
              <label>
                Tautan pendaftaran mitra
                <input
                  name="sourceUrl"
                  type="url"
                  required
                  maxLength={2000}
                  placeholder="https://"
                />
              </label>
              <p>
                Mahasiswa mendaftar melalui tautan mitra. Publikasi ini tidak mengirim CV melalui
                Magangkuy.
              </p>
              <label>
                Tenggat pendaftaran (WIB)
                <input name="closesAt" type="datetime-local" required />
              </label>
            </>
          )}
          <label>
            Dasar / alasan publikasi atau verifikasi
            <textarea name="reason" required maxLength={600} rows={2} />
          </label>
        </div>
        <button
          className="primary"
          type="submit"
          disabled={!campus || (kind === "listing" && !companies.length)}
        >
          {busy
            ? "Menyimpan…"
            : kind === "company"
              ? "Simpan mitra terverifikasi"
              : "Terbitkan ke publik"}
        </button>
      </fieldset>
      <button type="button" disabled={busy} onClick={refresh}>
        Muat ulang daftar
      </button>
    </form>
  );
}

function ManageAnnouncements({ context, signal }: { context: Context; signal: AbortSignal }) {
  const [items, setItems] = useState(context.announcements ?? []);
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const request = useRef<{ body: string; key: string } | null>(null);
  if (!context.announcements) return null;
  return (
    <section aria-label="Pengumuman yang diterbitkan">
      <h2>Kelola pengumuman</h2>
      <p role="status">{message}</p>
      {!items.length && <p>Tidak ada pengumuman aktif pada daftar ini.</p>}
      {items.map((item) => (
        <details key={`${item.id}:${item.version}`}>
          <summary>
            {context.campuses.find((c) => c.id === item.campusId)?.name} · {item.title}
          </summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || signal.aborted) return;
              const fields = new FormData(e.currentTarget);
              const withdraw = fields.has("withdraw");
              const input = publication.safeParse({
                id: item.id,
                version: item.version,
                reason: fields.get("reason"),
                ...(withdraw
                  ? { kind: "withdraw" }
                  : { kind: "correct", title: fields.get("title"), body: fields.get("body") }),
              });
              if (!input.success) {
                say("Periksa isian dan alasan perubahan.");
                return;
              }
              const body = JSON.stringify(input.data);
              if (request.current?.body !== body)
                request.current = { body, key: crypto.randomUUID() };
              wait(true);
              say("");
              try {
                const result = await publishCampus(
                  context.userId,
                  item.campusId,
                  input.data,
                  request.current.key,
                  signal,
                );
                if (signal.aborted) return;
                if (result.id !== item.id || result.version !== item.version + 1)
                  throw new PersonalClientError("invalid");
                const change = input.data;
                if (change.kind === "withdraw")
                  setItems((rows) => rows.filter((row) => row.id !== item.id));
                if (change.kind === "correct")
                  setItems((rows) =>
                    rows.map((row) =>
                      row.id === item.id
                        ? {
                            ...row,
                            title: change.title,
                            body: change.body,
                            version: result.version,
                          }
                        : row,
                    ),
                  );
                request.current = null;
                say(
                  withdraw ? "Pengumuman ditarik dari halaman publik." : "Pengumuman diperbarui.",
                );
              } catch (error) {
                if (!signal.aborted)
                  say(
                    error instanceof PersonalClientError ? messages[error.kind] : messages.service,
                  );
              } finally {
                if (!signal.aborted) wait(false);
              }
            }}
          >
            <fieldset disabled={busy}>
              <legend>Perubahan versi {item.version}</legend>
              <label>
                Judul pengumuman
                <input name="title" defaultValue={item.title} maxLength={140} required />
              </label>
              <label>
                Isi pengumuman
                <textarea name="body" defaultValue={item.body} maxLength={4000} required />
              </label>
              <label>
                Alasan perubahan (privat)
                <input name="reason" required maxLength={600} />
              </label>
              <label>
                <input type="checkbox" name="withdraw" /> Tarik dari halaman publik, bukan
                mengoreksi teks.
              </label>
              <button type="submit">Konfirmasi perubahan</button>
            </fieldset>
          </form>
        </details>
      ))}
    </section>
  );
}

export default function Publishing() {
  const [context, set] = useState<Context | null>(null);
  const [error, fail] = useState("");
  const [revision, refresh] = useState(0);
  const active = useRef<AbortController | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit reload after session or membership changes
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    set(null);
    fail("");
    void readPublishing(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) set(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          fail(e instanceof PersonalClientError ? messages[e.kind] : messages.service);
      });
    const invalidate = () => {
      controller.abort();
      set(null);
      fail(messages.session);
    };
    window.addEventListener(sessionChanged, invalidate);
    return () => {
      controller.abort();
      window.removeEventListener(sessionChanged, invalidate);
    };
  }, [revision]);
  return (
    <main className="wrap publishingPage">
      <nav aria-label="Navigasi akun">
        <a href="/portal">Portal akun</a>
        <a href="/beranda">Beranda</a>
        <a href="/pengumuman">Pengumuman</a>
        <a href="/masuk">Kelola akun dan MFA</a>
      </nav>
      <h1>Ruang penerbitan kampus</h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button type="button" onClick={() => refresh((v) => v + 1)}>
            Muat ulang
          </button>
        </>
      ) : !context ? (
        <p role="status">Memuat hak akses…</p>
      ) : (
        <>
          <p>
            Peran akun:{" "}
            <strong>{context.role ? roleLabels[context.role] : "Belum ditetapkan"}</strong>
          </p>
          {context.role === "student" && (
            <a href="/ruang-kerja">Buka ruang kerja siswa / mahasiswa</a>
          )}
          {context.role === "company" && (
            <a href="/akun/mitra">Buka lowongan dan kandidat yang ditugaskan</a>
          )}
          {context.role !== "campus_admin" || !context.campuses.length ? (
            <p>
              Publikasi memerlukan peran admin kampus dan keanggotaan aktif yang disetujui operator.
            </p>
          ) : !context.mfa ? (
            <>
              <p role="alert">
                Verifikasi ulang MFA sebelum menerbitkan. Verifikasi faktor kedua berlaku kurang
                dari 10 menit.
              </p>
              <a href="/masuk">Kelola sesi dan masuk kembali</a>
              <button type="button" onClick={() => refresh((v) => v + 1)}>
                Periksa kembali MFA
              </button>
            </>
          ) : (
            active.current && (
              <>
                <button type="button" onClick={() => refresh((v) => v + 1)}>
                  Muat ulang daftar pengumuman
                </button>
                <ManageAnnouncements context={context} signal={active.current.signal} />
                <PublishForm
                  key={revision}
                  context={context}
                  signal={active.current.signal}
                  refresh={() => refresh((v) => v + 1)}
                />
              </>
            )
          )}
        </>
      )}
    </main>
  );
}

export function Announcements() {
  const [items, set] = useState<ReturnType<typeof announcementList.parse>["items"] | null>(null);
  const [error, fail] = useState(false);
  const [revision, refresh] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit retry
  useEffect(() => {
    const controller = new AbortController();
    set(null);
    fail(false);
    void fetch("/api/v1/announcements", {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return announcementList.parse(await r.json());
      })
      .then((data) => {
        if (!controller.signal.aborted) set(data.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [revision]);
  return (
    <main className="wrap publishingPage">
      <nav aria-label="Navigasi pengumuman">
        <a href="/beranda">Beranda</a>
        <a href="/jelajah">Lowongan magang</a>
        <a href="/publikasi">Ruang penerbitan</a>
      </nav>
      <h1>Pengumuman kampus</h1>
      <p>
        Informasi resmi yang diterbitkan admin kampus. Menampilkan hingga 50 pengumuman terbaru.
      </p>
      {error ? (
        <>
          <p role="alert">Pengumuman belum tersedia.</p>
          <button type="button" onClick={() => refresh((v) => v + 1)}>
            Coba lagi
          </button>
        </>
      ) : !items ? (
        <p role="status">Memuat pengumuman…</p>
      ) : !items.length ? (
        <p>Belum ada pengumuman.</p>
      ) : (
        items.map((item) => (
          <article className="announcement" key={item.id}>
            <p>
              {item.campus} ·{" "}
              <time dateTime={item.publishedAt}>
                {new Date(item.publishedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}{" "}
                WIB
              </time>
            </p>
            <h2>{item.title}</h2>
            <p className="announcementBody">{item.body}</p>
          </article>
        ))
      )}
    </main>
  );
}
