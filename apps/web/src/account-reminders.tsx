import { kinds } from "@mk/contracts/reminders";
import { transitions } from "@mk/contracts/tracker";
import { useEffect, useRef, useState } from "react";
import {
  PersonalClientError,
  readInbox,
  type readWorkspace,
  saveReminder,
  updateInbox,
} from "./personal-client";

type Data = Awaited<ReturnType<typeof readWorkspace>>;
type Props = {
  userId: string;
  signal: AbortSignal;
  invalidate: () => void;
  items: NonNullable<Data["applications"]>["items"];
  saved: NonNullable<Data["bookmarks"]>["items"];
  revision: number;
};
const wib = (at: string) =>
  new Date(at).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  });
export default function AccountReminders({
  userId,
  signal,
  invalidate,
  items,
  saved,
  revision,
}: Props) {
  const [box, setBox] = useState<Awaited<ReturnType<typeof readInbox>> | null>(null);
  const [editing, edit] = useState<string | null>(null);
  const [target, select] = useState("");
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const pending = useRef(false);
  const [refresh, reload] = useState(0);
  const options = [
    ...items
      .filter((item) => transitions[item.status].length)
      .map((item) => ({
        id: item.id,
        title: item.title,
        listing: false,
        apply: item.status === "preparing",
      })),
    ...saved
      .filter((item) => item.title)
      .map((item) => ({ id: item.id, title: item.title, listing: true, apply: true })),
  ];
  const current = options.find((option) => option.id === target);
  const name = (id: string) =>
    options.find((o) => o.id === id)?.title ?? "Target tidak ada di halaman ini";
  // biome-ignore lint/correctness/useExhaustiveDependencies: reconcile after a mutation or a parent refresh
  useEffect(() => {
    const controller = new AbortController();
    const active = AbortSignal.any([signal, controller.signal]);
    let timer: number;
    async function load() {
      try {
        const data = await readInbox(userId, active);
        if (!active.aborted) setBox(data);
      } catch (error) {
        if (active.aborted) return;
        if (error instanceof PersonalClientError && ["access", "session"].includes(error.kind))
          return invalidate();
        setBox(null);
      }
      if (!active.aborted) timer = window.setTimeout(load, 60000);
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [userId, signal, invalidate, refresh, revision]);
  async function run(action: () => Promise<unknown>, success: string) {
    if (pending.current || signal.aborted) return;
    pending.current = true;
    wait(true);
    say("");
    try {
      await action();
      if (signal.aborted) return;
      edit(null);
      select("");
      say(success);
      reload((n) => n + 1);
    } catch (e) {
      if (signal.aborted) return;
      const reason = e instanceof PersonalClientError ? e.kind : "service";
      if (reason === "session" || reason === "access") return invalidate();
      say(
        reason === "conflict"
          ? "Jadwal tersebut sudah ada."
          : "Jadwal belum diperbarui. Periksa target dan pilih waktu mendatang sebelum tenggat.",
      );
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return (
    <section aria-label="Pengingat akun">
      <h3>Pengingat akun · WIB</h3>
      {box ? (
        <>
          {box.notifications.map((n) => (
            <div key={n.id}>
              <p>
                {kinds[n.kind]} · {name(n.target)} · {wib(n.createdAt)}
              </p>
              {!n.readAt ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() => updateInbox(userId, n.id, "read", signal), "Notifikasi dibaca.")
                  }
                >
                  Tandai dibaca
                </button>
              ) : (
                <span>Sudah dibaca</span>
              )}
            </div>
          ))}
          {box.scheduled.map((r) => (
            <div key={r.id}>
              <p>
                {kinds[r.kind]} · {name(r.target)} · {wib(r.dueAt)}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  edit(r.id);
                  select(r.target);
                  say("");
                }}
              >
                Ubah jadwal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(() => updateInbox(userId, r.id, "cancel", signal), "Jadwal dibatalkan.")
                }
              >
                Batalkan pengingat
              </button>
            </div>
          ))}
          {options.length > 0 && (
            <form
              key={editing ?? "new"}
              onSubmit={(e) => {
                e.preventDefault();
                if (!current) return;
                const values = new FormData(e.currentTarget);
                const input = {
                  ...(current.listing ? { listingId: target } : { applicationId: target }),
                  kind: values.get("kind"),
                  dueAt: `${values.get("due")}:00+07:00`,
                  zone: "Asia/Jakarta",
                  channel: "in_app",
                };
                const form = e.currentTarget;
                void run(async () => {
                  await saveReminder(userId, editing, input, signal);
                  form.reset();
                }, "Pengingat tersimpan.");
              }}
            >
              <label>
                Ingatkan saya tentang
                <select
                  required
                  disabled={busy}
                  value={current ? target : ""}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Pilih lamaran atau simpanan</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} · {o.listing ? "Simpanan" : "Lamaran"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Jenis pengingat
                <select
                  disabled={busy}
                  name="kind"
                  key={target}
                  defaultValue={box.scheduled.find((r) => r.id === editing)?.kind}
                >
                  {Object.entries(kinds)
                    .filter(([k]) => (k === "apply" ? current?.apply : !current?.listing))
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Waktu pengingat WIB
                <input type="datetime-local" name="due" required disabled={busy} />
              </label>
              <button type="submit" disabled={busy || !current}>
                {editing ? "Simpan jadwal baru" : "Jadwalkan pengingat"}
              </button>
              {editing && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    edit(null);
                    select("");
                  }}
                >
                  Batal mengubah
                </button>
              )}
            </form>
          )}
        </>
      ) : (
        <p>Pengingat belum tersedia.</p>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
