import { days, type Job } from "@mk/contracts/catalog";
import { dashboard, nextMidnight, type Task } from "@mk/contracts/dashboard";
import { kinds } from "@mk/contracts/reminders";
import { stages } from "@mk/contracts/tracker";
import {
  ArrowRight,
  Bell,
  Bookmark,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  Clock3,
  Compass,
  History,
  Plus,
  Send,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Due, date, Logo } from "./panels";
import type { Center } from "./reminder-store";
import { readEntries, temporary } from "./tab-store";
import "./home.css";

type Go = (path: string, replace?: boolean, fromList?: boolean) => void;
function useClock() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const sync = () => set(Date.now());
    const timer = window.setTimeout(sync, Math.max(1, nextMidnight(now) - Date.now()));
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
    };
  }, [now]);
  return now;
}
function Agenda({ label, items, go }: { label: string; items: Task[]; go: Go }) {
  if (!items.length) return null;
  return (
    <section className="agenda" aria-label={label}>
      <h3>
        {label} <span>{items.length}</span>
      </h3>
      {items.map((t) => (
        <button
          type="button"
          className="dueRow"
          key={t.id}
          onClick={() =>
            go(t.tracked ? `/lamaran/${t.id}` : `/lowongan/${t.id}`, false, !t.tracked)
          }
        >
          <span className={t.offset < 0 ? "cal late" : t.offset === 0 ? "cal now" : "cal"}>
            <strong>{Number(t.deadline.slice(-2))}</strong>
            {new Date(t.deadline).toLocaleDateString("id-ID", {
              month: "short",
              timeZone: "Asia/Jakarta",
            })}
          </span>
          <span className="roleName">
            <strong>{t.title}</strong>
            <small>
              {t.company} · {t.tracked ? "Persiapan" : "Tersimpan"}
            </small>
          </span>
          <span className="distance">
            {t.offset < 0
              ? `Lewat ${-t.offset} hari`
              : t.offset === 0
                ? "Hari ini"
                : t.offset === 1
                  ? "Besok"
                  : `${t.offset} hari lagi`}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}

export default function Home({
  center,
  jobs,
  saved,
  go,
  status,
  retry,
}: {
  center: Center;
  jobs: Job[];
  saved: string[];
  go: Go;
  status: "loading" | "error" | "ready";
  retry: () => void;
}) {
  const now = useClock();
  const { overdue, today, upcoming, recent, counts, empty } = dashboard(
    readEntries(),
    jobs,
    saved,
    now,
  );
  const highlights = jobs.filter((j) => (days(j) ?? 0) >= 0).slice(0, 3);
  const total = overdue.length + today.length + upcoming.length;
  const day = new Date(now).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  return (
    <main className="wrap home">
      <section className={empty ? "homeHero startHere" : "homeHero"}>
        <p>
          <CalendarDays />
          {day} · WIB
        </p>
        <h1>{empty ? "Mulai cari tempat magang" : "Agenda magangmu"}</h1>
        <p aria-live="polite">
          {empty
            ? "Temukan lowongan atau catat lamaran dari sumber lain."
            : today.length
              ? `Ada ${today.length} lowongan dengan tenggat hari ini.`
              : status === "ready"
                ? "Tidak ada tenggat hari ini."
                : "Jadwal katalog belum lengkap."}
        </p>
        <div>
          <button type="button" className="lightAction" onClick={() => go("/ruang-kerja")}>
            Buka daftar perangkat
          </button>
          {empty && (
            <button type="button" className="primary" onClick={() => go("/jelajah")}>
              <Compass />
              Jelajahi lowongan
            </button>
          )}
          <button
            type="button"
            className={empty ? "lightAction" : "primary"}
            onClick={() => go("/lamaran/baru")}
          >
            <Plus />
            {empty ? "Catat lamaran" : "Tambah lamaran"}
          </button>
          {!empty && (
            <button className="lightAction" type="button" onClick={() => go("/lamaran")}>
              Lihat lamaran
              <ArrowRight />
            </button>
          )}
        </div>
      </section>
      {empty && (
        <section className="homeCard highlights">
          <h2>
            <Compass />
            Lowongan terbaru
          </h2>
          {status === "loading" ? (
            <p role="status">Memuat lowongan…</p>
          ) : status === "error" ? (
            <div role="alert">
              Katalog belum tersedia.{" "}
              <button type="button" onClick={retry}>
                Coba lagi
              </button>
            </div>
          ) : highlights.length ? (
            <div className="highlightsGrid">
              {highlights.map((j) => (
                <button
                  type="button"
                  key={j.id}
                  onClick={() => go(`/lowongan/${j.id}`, false, true)}
                >
                  <Logo j={j} />
                  <span className="roleName">
                    <strong>{j.title}</strong>
                    <small>
                      {j.city} · {j.mode}
                    </small>
                    <Due j={j} />
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : (
            <p>Belum ada lowongan terbuka di halaman pertama.</p>
          )}
        </section>
      )}
      {(center.pending.length > 0 || center.unread > 0) && (
        <section className="mySchedule homeCard">
          <h2>
            <Bell />
            Pengingat
          </h2>
          {center.pending.slice(0, 3).map((r) => (
            <button key={r.id} type="button" onClick={() => go("/notifikasi")}>
              <span>
                {kinds[r.kind]} ·{" "}
                {center.list.find((t) => t.key === r.target)?.title ?? "Menunggu katalog"}
              </span>
              <time dateTime={r.dueAt}>
                {new Date(r.dueAt).toLocaleString("id-ID", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Jakarta",
                })}{" "}
                WIB
              </time>
            </button>
          ))}
          <button type="button" onClick={() => go("/notifikasi")}>
            Lihat notifikasi ({center.unread} belum dibaca)
            <ArrowRight />
          </button>
        </section>
      )}
      {!empty && (
        <div className="homeGrid">
          <section className="homeCard deadlines">
            <h2>
              <Clock3 />
              Tenggat pendaftaran
            </h2>
            {status === "error" ? (
              <div role="alert">
                Tenggat katalog gagal dimuat.{" "}
                <button type="button" onClick={retry}>
                  Coba lagi
                </button>
              </div>
            ) : (
              status === "loading" && <p role="status">Memuat tenggat katalog…</p>
            )}
            <Agenda label="Terlambat" items={overdue} go={go} />
            <Agenda label="Hari ini" items={today} go={go} />
            <Agenda label="7 hari ke depan" items={upcoming} go={go} />
            {!total && status === "ready" && (
              <div className="calm">
                <CalendarCheck />
                <h3>Belum ada tenggat dekat</h3>
                <p>
                  Lowongan tersimpan dan lamaran tahap Persiapan akan muncul di sini saat tenggatnya
                  mendekat.
                </p>
                <button type="button" onClick={() => go("/jelajah")}>
                  Jelajahi lowongan <ArrowRight />
                </button>
              </div>
            )}
          </section>
          <div className="homeSide">
            <section className="homeCard summary">
              <h2>
                <ChartNoAxesColumn />
                Ringkasan
              </h2>
              <dl>
                {(
                  [
                    [Bookmark, "Tersimpan", counts.bookmarks],
                    [Send, "Terkirim", counts.submitted],
                    [Clock3, "Aktif", counts.active],
                  ] as const
                ).map(([Icon, name, n]) => (
                  <div key={name}>
                    <dt>
                      <Icon />
                      {name}
                    </dt>
                    <dd>{n}</dd>
                  </div>
                ))}
              </dl>
              <p>Aktif mencakup lamaran terkirim yang masih dalam proses. Arsip tidak dihitung.</p>
              <button type="button" onClick={() => go("/tersimpan")}>
                Lihat tersimpan <ArrowRight />
              </button>
            </section>
            <section className="homeCard updates">
              <h2>
                <History />
                Perubahan tahap
              </h2>
              {!recent.length && <p>Riwayat muncul setelah kamu mencatat lamaran.</p>}
              {recent.map((event) => (
                <button
                  type="button"
                  key={`${event.id}:${event.seq}`}
                  onClick={() => go(`/lamaran/${event.id}`)}
                >
                  <span className="roleName">
                    <small>
                      {stages[event.stage]} · {date(event.at)}
                    </small>
                    <strong>{event.title}</strong>
                    <small>{event.company}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </section>
          </div>
        </div>
      )}
      <div className="portalLinks">
        <a href="/kampus">
          Portal kampus <ArrowRight />
        </a>
        <a href="/mitra">
          Portal mitra <ArrowRight />
        </a>
        <a href="/simulasi-internal">
          Simulasi lamaran internal <ArrowRight />
        </a>
      </div>
      <p className="homeFoot">
        Simulasi ·{" "}
        {temporary()
          ? "Data lamaran hilang saat dimuat ulang."
          : "Pilihan hanya tersimpan di tab ini."}{" "}
        Tanggal mengikuti jam perangkat dalam WIB.
      </p>
    </main>
  );
}
