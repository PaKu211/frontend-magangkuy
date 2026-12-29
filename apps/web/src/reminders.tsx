import {
  allowed,
  type Kind,
  kinds,
  type Reminder,
  remindAgain,
  schedule,
  type Target,
} from "@mk/contracts/reminders";
import {
  Bell,
  BellPlus,
  BellRing,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  Clock3,
  Download,
  Inbox,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { type CalendarItem, calendar, upcoming } from "./calendar";
import { Modal } from "./panels";
import type { Center } from "./reminder-store";
import "./reminders.css";

type Go = (path: string, replace?: boolean, fromList?: boolean) => void;
export function stamp(iso: string) {
  return `${new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  })} WIB`;
}
function local(ms: number) {
  return new Date(ms + 7 * 3600000).toISOString().slice(0, 16);
}
type Form = { target: string; edit?: Reminder; repeat?: Reminder };
function afterMinutes(minutes: number) {
  return local((Math.ceil(Date.now() / 60000) + minutes) * 60000);
}
function Editor({
  form,
  options,
  center,
  close,
  done,
}: {
  form: Form;
  options: Target[];
  center: Center;
  close: () => void;
  done: () => void;
}) {
  const [key, setKey] = useState(form.target);
  const target = options.find((t) => t.key === key);
  const [choice, choose] = useState<Kind | undefined>(form.repeat?.kind ?? form.edit?.kind);
  const kind = choice ?? (target && allowed(target, "apply", Date.now()) ? "apply" : "follow");
  const [value, change] = useState(() =>
    form.repeat ? afterMinutes(15) : form.edit ? local(Date.parse(form.edit.dueAt)) : "",
  );
  const [error, fail] = useState("");
  const now = Date.now();
  return (
    <Modal
      title={form.repeat ? "Ingatkan lagi" : form.edit ? "Ubah pengingat" : "Tambah pengingat"}
      close={close}
    >
      <form
        className="panelbody reminderForm"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          fail("");
          if (!target) {
            fail("Pilih posisi yang masih aktif.");
            return;
          }
          try {
            if (
              center.commit((rows) =>
                form.repeat
                  ? remindAgain(rows, target, form.repeat.id, value, Date.now())
                  : schedule(rows, target, kind, value, Date.now(), form.edit?.id),
              )
            )
              done();
            else fail("Jadwal belum tersimpan. Periksa penyimpanan tab dan coba lagi.");
          } catch (err) {
            fail((err as Error).message);
            document.getElementById("due")?.focus();
          }
        }}
      >
        <label>
          Posisi
          <select
            disabled={!!form.repeat}
            value={key}
            onChange={(e) => {
              const v = e.target.value;
              setKey(v);
              choose(undefined);
              fail("");
            }}
          >
            <option value="">Pilih posisi</option>
            {options.map((t) => (
              <option key={t.key} value={t.key}>
                {t.title} · {t.company} ({t.key.startsWith("job:") ? "Tersimpan" : "Lamaran"})
              </option>
            ))}
          </select>
        </label>
        <label>
          Jenis pengingat
          <select
            disabled={!target || !!form.repeat}
            value={kind}
            onChange={(e) => {
              choose(e.target.value as Kind);
              fail("");
            }}
          >
            {Object.entries(kinds)
              .filter(([k]) => target && allowed(target, k as Kind, now))
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        {kind === "apply" && target?.closes && (
          <small>
            Pendaftaran berakhir {stamp(new Date(target.closes - 60000).toISOString())}.
          </small>
        )}
        <label htmlFor="due">
          Ingatkan pada (WIB)
          <input
            type="datetime-local"
            id="due"
            value={value}
            required
            aria-describedby="when"
            onChange={(e) => {
              change(e.target.value);
              fail("");
            }}
          />
        </label>
        <div className="quickTime">
          {[
            [15, "15 menit lagi"],
            [60, "1 jam lagi"],
            [1440, "Besok"],
          ].map(([minutes, label]) => (
            <button
              type="button"
              key={label}
              onClick={() => {
                change(afterMinutes(Number(minutes)));
                fail("");
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p id="when">
          {value && Number.isFinite(Date.parse(`${value}:00+07:00`))
            ? stamp(new Date(`${value}:00+07:00`).toISOString())
            : "Pilih waktu notifikasi dalam zona Jakarta."}
        </p>
        {error && <p role="alert">{error}</p>}
        {form.repeat && (
          <small>
            Setelah disimpan, notifikasi ini ditandai dibaca. Pengingat baru akan muncul pada waktu
            yang kamu pilih.
          </small>
        )}
        <div className="confirm">
          <button type="button" onClick={close}>
            Batal
          </button>
          <button type="submit" className="primary">
            Simpan pengingat
          </button>
        </div>
      </form>
    </Modal>
  );
}
function CalendarExport({ items, close }: { items: CalendarItem[]; close: () => void }) {
  const [selected, select] = useState(() => new Set(items.map(({ reminder }) => reminder.id)));
  const [details, showDetails] = useState(false);
  const [error, setError] = useState("");
  const chosen = items.filter(({ reminder }) => selected.has(reminder.id));
  function download() {
    const now = new Date();
    if (chosen.some(({ reminder }) => Date.parse(reminder.dueAt) <= now.getTime())) {
      setError("Jadwal sudah berubah. Tutup dan pilih ulang pengingat.");
      return;
    }
    const file = new Blob([calendar(chosen, details, now)], {
      type: "text/calendar;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "pengingat-magangkuy.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    close();
  }
  return (
    <Modal title="Ekspor ke kalender" close={close}>
      <div className="panelbody calendarExport">
        <fieldset>
          <legend>Pilih pengingat</legend>
          {items.map(({ reminder: r, target: t }) => (
            <label key={r.id}>
              <input
                type="checkbox"
                checked={selected.has(r.id)}
                onChange={(e) => {
                  const next = new Set(selected);
                  if (e.target.checked) next.add(r.id);
                  else next.delete(r.id);
                  select(next);
                }}
              />
              <span>
                <strong>
                  {kinds[r.kind]} · {t.title}
                </strong>
                <span>{t.company}</span>
                <time dateTime={r.dueAt}>{stamp(r.dueAt)}</time>
              </span>
            </label>
          ))}
          {!items.length && <p>Tidak ada pengingat mendatang.</p>}
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={details}
            onChange={(e) => showDetails(e.target.checked)}
          />
          Sertakan nama posisi dan perusahaan
        </label>
        <p>
          Buka file .ics di aplikasi kalender. Jika jadwal berubah, perbarui juga di kalender.
          Catatan pribadi tidak disertakan.
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="actions">
        <button type="button" onClick={close}>
          Batal
        </button>
        <button className="primary" type="button" onClick={download} disabled={!chosen.length}>
          <Download /> Unduh .ics ({chosen.length})
        </button>
      </div>
    </Modal>
  );
}

export default function Notifications({
  center,
  go,
  initial,
  status,
  reload,
}: {
  center: Center;
  go: Go;
  initial: string | null;
  status: string;
  reload: () => void;
}) {
  const { pending, inbox, unread, list, commit } = center;
  const [form, setForm] = useState<Form | null>(initial ? { target: initial } : null);
  const [remove, setRemove] = useState<Reminder>();
  const [exporting, setExporting] = useState(false);
  const calendarItems = upcoming(pending, list, Date.now());
  const [filter, setFilter] = useState(false);
  const [message, say] = useState("");
  const options = list.filter(
    (t) => !t.inactive && (t.key.startsWith("app:") || allowed(t, "apply", Date.now())),
  );
  const close = () => {
    setForm(null);
    if (initial) go("/notifikasi", true);
  };
  function mark(id?: string) {
    const at = new Date().toISOString();
    return commit((rows) =>
      rows.map((r) => (r.firedAt && !r.readAt && (!id || id === r.id) ? { ...r, readAt: at } : r)),
    );
  }
  const shown = inbox.filter((r) => !filter || !r.readAt);
  function card(r: Reminder) {
    const t = list.find((x) => x.key === r.target);
    if (!t) return <p key={r.id}>Menunggu data katalog…</p>;
    const fresh = r.firedAt && !r.readAt;
    return (
      <div className={fresh ? "remRow fresh" : "remRow"} key={r.id}>
        <button
          type="button"
          className="remLink"
          onClick={() => {
            if (fresh && !mark(r.id)) return;
            go(t.path, false, t.key.startsWith("job:"));
          }}
        >
          <span className={`remIcon ${r.kind}`}>{r.firedAt ? <Bell /> : <CalendarClock />}</span>
          <span>
            <small>
              {kinds[r.kind]}
              {fresh ? " · Belum dibaca" : ""}
            </small>
            <strong>{t.title}</strong>
            <span>{t.company}</span>
            <time dateTime={r.dueAt}>{stamp(r.dueAt)}</time>
          </span>
          <ChevronRight />
        </button>
        {!r.firedAt ? (
          <div className="remControls">
            <button type="button" onClick={() => setForm({ target: r.target, edit: r })}>
              <Pencil />
              Ubah
            </button>
            <button type="button" onClick={() => setRemove(r)}>
              <Trash2 />
              Batalkan
            </button>
          </div>
        ) : (
          fresh && (
            <div className="remControls inboxActions">
              {allowed(t, r.kind, Date.now()) && (
                <button type="button" onClick={() => setForm({ target: r.target, repeat: r })}>
                  <BellRing /> Ingatkan lagi
                </button>
              )}
              <button type="button" onClick={() => mark(r.id)}>
                <CheckCheck />
                Tandai dibaca
              </button>
            </div>
          )
        )}
      </div>
    );
  }
  return (
    <main className="wrap alerts">
      <div className="alertTitle">
        <div>
          <h1>Notifikasi</h1>
          <p aria-live="polite">
            {unread ? `${unread} belum dibaca` : "Semua sudah dibaca"} · {pending.length} terjadwal
          </p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            say("");
            setForm({ target: options[0]?.key ?? "" });
          }}
        >
          <BellPlus />
          Tambah pengingat
        </button>
      </div>
      <div className="alertHint">
        <Clock3 />
        <p>
          Biarkan tab ini terbuka untuk menerima pengingat. Jadwal diperiksa kembali saat kamu
          kembali.
        </p>
      </div>
      {status === "error" && (
        <p role="alert">
          Jadwal katalog menunggu data lowongan.{" "}
          <button type="button" onClick={reload}>
            Coba lagi
          </button>
        </p>
      )}
      {center.error && (
        <p role="alert">
          {center.error}
          <button type="button" onClick={center.retry}>
            Coba lagi
          </button>
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <div className="alertGrid">
        <section aria-label="Kotak masuk">
          <div className="alertTitle">
            <h2>
              <Inbox />
              Kotak masuk
            </h2>
            {!!unread && (
              <button type="button" onClick={() => mark()}>
                <CheckCheck />
                Baca semua
              </button>
            )}
          </div>
          <div className="switch">
            <button type="button" aria-pressed={!filter} onClick={() => setFilter(false)}>
              Semua ({inbox.length})
            </button>
            <button type="button" aria-pressed={filter} onClick={() => setFilter(true)}>
              Belum dibaca ({unread})
            </button>
          </div>
          {shown.map(card)}
          {!shown.length && (
            <div className="remEmpty">
              <Inbox />
              <h3>{filter ? "Semua sudah dibaca" : "Kotak masuk kosong"}</h3>
              <p>Notifikasi akan muncul saat waktu pengingat tiba.</p>
            </div>
          )}
        </section>
        <section aria-label="Terjadwal">
          <h2>
            <CalendarClock />
            Terjadwal ({pending.length})
          </h2>
          {calendarItems.length > 0 && (
            <button type="button" className="calendarButton" onClick={() => setExporting(true)}>
              <Download /> Ekspor ke kalender
            </button>
          )}
          {pending.map(card)}
          {!pending.length && (
            <div className="remEmpty">
              <CalendarClock />
              <h3>Belum ada jadwal</h3>
              <p>Atur pengingat dari lowongan tersimpan atau lamaran aktif.</p>
              <button type="button" onClick={() => go("/lamaran")}>
                Buka lamaran
                <ChevronRight />
              </button>
            </div>
          )}
        </section>
      </div>
      {exporting && <CalendarExport items={calendarItems} close={() => setExporting(false)} />}
      {form &&
        (options.length ? (
          <Editor
            form={form}
            options={options}
            center={center}
            close={close}
            done={() => {
              close();
              say("Pengingat dijadwalkan.");
            }}
          />
        ) : (
          <Modal title="Tambah pengingat" close={close}>
            <div className="panelbody edit">
              <p>
                {status === "loading"
                  ? "Memuat posisi…"
                  : "Simpan lowongan yang masih terbuka atau catat lamaran terlebih dahulu."}
              </p>
              <button type="button" className="primary" onClick={() => go("/jelajah")}>
                Jelajahi lowongan
              </button>
              <button type="button" onClick={() => go("/lamaran/baru")}>
                Catat lamaran
              </button>
            </div>
          </Modal>
        ))}
      {remove && (
        <Modal title="Batalkan pengingat?" close={() => setRemove(undefined)}>
          <div className="panelbody edit">
            <p>
              {kinds[remove.kind]} · {stamp(remove.dueAt)}
            </p>
            <p>Lamaran dan catatanmu tetap tersimpan.</p>
            <div className="confirm">
              <button type="button" onClick={() => setRemove(undefined)}>
                Kembali
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  let cancelled = false;
                  if (
                    commit((rows) =>
                      rows.filter((r) => {
                        if (r.id === remove.id && !r.firedAt) {
                          cancelled = true;
                          return false;
                        }
                        return true;
                      }),
                    )
                  ) {
                    say(cancelled ? "Pengingat dibatalkan." : "Jadwal sudah berubah.");
                    setRemove(undefined);
                  }
                }}
              >
                Ya, batalkan
              </button>
            </div>
            {center.error && <p role="alert">{center.error}</p>}
          </div>
        </Modal>
      )}
    </main>
  );
}
