import { nextMidnight } from "@mk/contracts/dashboard";
import { stages } from "@mk/contracts/tracker";
import { useEffect, useState } from "react";
import { catalogLink } from "./listing-route";
import { PersonalClientError, readAccountDashboard } from "./personal-client";

export default function AccountDashboard({
  userId,
  signal,
  invalidate,
}: {
  userId: string;
  signal: AbortSignal;
  invalidate: () => void;
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof readAccountDashboard>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current: AbortController | undefined;
    let timer: number;
    async function load() {
      current?.abort();
      current = new AbortController();
      const request = AbortSignal.any([signal, current.signal]);
      window.clearTimeout(timer);
      const now = Date.now();
      timer = window.setTimeout(load, nextMidnight(now) - now + 500);
      try {
        const result = await readAccountDashboard(userId, request);
        if (request.aborted) return;
        setData(result);
        setFailed(false);
      } catch (e) {
        if (request.aborted) return;
        if (e instanceof PersonalClientError && ["access", "session"].includes(e.kind))
          return invalidate();
        setData(null);
        setFailed(true);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => {
      window.clearTimeout(timer);
      current?.abort();
      window.removeEventListener("focus", load);
    };
  }, [userId, signal, invalidate]);
  if (!data)
    return failed ? <p>Agenda belum tersedia. Perbarui ringkasan untuk mencoba lagi.</p> : null;
  return (
    <section aria-label="Agenda akun">
      <h3>Agenda magang · WIB</h3>
      <p>
        {data.counts.bookmarks} simpanan · {data.counts.submitted} terkirim · {data.counts.active}{" "}
        aktif
      </p>
      {data.empty && (
        <p>
          <a href={catalogLink()}>Jelajahi lowongan</a> atau{" "}
          <a href="#catat-akun">catat lamaran eksternal</a>.
        </p>
      )}
      {(
        [
          ["overdue", "Terlewat"],
          ["today", "Hari ini"],
          ["upcoming", "Tujuh hari ke depan"],
        ] as const
      ).map(
        ([group, label]) =>
          data[group].length > 0 && (
            <div key={group}>
              <h4>{label}</h4>
              <ul>
                {data[group].map((task) => (
                  <li key={task.id}>
                    <time dateTime={task.deadline}>{task.deadline}</time> · {task.title} ·{" "}
                    {task.company}
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
      {data.recent.length > 0 && (
        <>
          <h4>Perubahan terakhir</h4>
          <ol>
            {data.recent.map((event) => (
              <li key={`${event.id}:${event.at}:${event.stage}`}>
                {event.title} · {stages[event.stage]}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
