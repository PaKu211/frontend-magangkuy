import { days, type Job } from "@mk/contracts/catalog";
import { dashboard, nextMidnight, type Task } from "@mk/contracts/dashboard";
import { kinds } from "@mk/contracts/reminders";
import { stages } from "@mk/contracts/tracker";
import {
  ArrowRight,
  Bell,
  Bookmark,
  BookOpen,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock3,
  Compass,
  Files,
  History,
  Plus,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { readDocs } from "./doc-store";
import { JobCover } from "./job-cover";
import { Due, date, Logo, money } from "./panels";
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
        {label} <span className="num">{items.length}</span>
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
          <span className="distance num">
            {t.offset < 0
              ? `Lewat ${-t.offset} hari`
              : t.offset === 0
                ? "Hari ini"
                : t.offset === 1
                  ? "Besok"
                  : `${t.offset} hari lagi`}
          </span>
          <ChevronRight aria-hidden="true" />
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
  const entries = readEntries();
  const docs = readDocs();
  const readyDocs = docs.filter((d) => d.state === "ready").length;
  const { overdue, today, upcoming, recent, counts, empty } = dashboard(entries, jobs, saved, now);
  const trackedIds = new Set(entries.map((e) => e.id));
  const savedQueue = jobs.filter((j) => saved.includes(j.id) && !trackedIds.has(j.id)).slice(0, 3);
  const highlights = jobs.filter((j) => (days(j) ?? 0) >= 0).slice(0, 3);
  const total = overdue.length + today.length + upcoming.length;
  const day = new Date(now).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const metrics = [
    {
      label: "Tersimpan",
      value: counts.bookmarks,
      note: "Belum dilamar",
      path: "/tersimpan",
      icon: Bookmark,
    },
    {
      label: "Lamaran aktif",
      value: counts.active,
      note: `${counts.submitted} terkirim`,
      path: "/lamaran",
      icon: BriefcaseBusiness,
    },
    {
      label: "Pengingat",
      value: center.pending.length,
      note: center.unread ? `${center.unread} belum dibaca` : "Semua terbaca",
      path: "/notifikasi",
      icon: Bell,
    },
    {
      label: "Dokumen siap",
      value: readyDocs,
      note: `${docs.length} versi di tab ini`,
      path: "/dokumen",
      icon: Files,
    },
  ] as const;

  return (
    <main className="wrap home">
      <section className="homeShowcase">
        <div className="homeHeroCopy">
          <p className="homeDate">
            <CalendarDays aria-hidden="true" />
            <span>{day} · WIB</span>
          </p>
          <h1>{empty ? "Kelola perjalanan magangmu di satu tempat" : "Agenda magangmu"}</h1>
          <p className="homeLead" aria-live="polite">
            {empty
              ? "Simpan posisi incaran, siapkan versi CV, atur pengingat tenggat, dan pantau progres lamaranmu secara terarah."
              : today.length
                ? `Ada ${today.length} lowongan dengan tenggat hari ini. Pastikan dokumen dan catatanmu siap.`
                : status === "ready"
                  ? "Tidak ada tenggat hari ini. Gunakan waktu ini untuk merapikan CV atau meninjau lowongan tersimpan."
                  : "Menyelaraskan jadwal katalog terbaru."}
          </p>
          <div className="homeHeroActions">
            <button
              type="button"
              className="primary"
              onClick={() => go(empty ? "/jelajah" : "/lamaran/baru")}
            >
              {empty ? <Compass aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {empty ? "Jelajahi lowongan" : "Tambah lamaran"}
            </button>
            <button
              type="button"
              className="lightAction"
              onClick={() => go(empty ? "/lamaran/baru" : "/lamaran")}
            >
              {empty ? "Catat lamaran luar" : "Lihat lamaran"}
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
          <a className="homeRelayCTA" href="/relay?lang=en">
            <span className="homeRelayMark" aria-hidden="true">
              R
            </span>
            <span className="homeRelayCopy">
              <strong>Meet Relay</strong>
              <small>Compare internships against your personal goals · English demo</small>
            </span>
            <ArrowRight aria-hidden="true" />
          </a>
        </div>
        <div className="homeHeroMedia" aria-hidden="true">
          <img src="/hero-campus.jpg" alt="" referrerPolicy="no-referrer" />
          <div className="homeMediaCaption">
            <strong>Ruang persiapan mahasiswa</strong>
            <span>Tersimpan lokal di tab ini · Data simulasi</span>
          </div>
        </div>
      </section>

      <section className="homeKpiStrip" aria-label="Ringkasan ruang kerja">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <button key={m.label} type="button" className="kpiCard" onClick={() => go(m.path)}>
              <span className="kpiHead">
                <Icon aria-hidden="true" />
                <span>{m.label}</span>
              </span>
              <strong className="num">{m.value}</strong>
              <small>{m.note}</small>
            </button>
          );
        })}
      </section>

      {(center.pending.length > 0 || center.unread > 0) && (
        <section className="mySchedule homeCard" aria-label="Pengingat mendatang">
          <div className="sectionRow">
            <h2>
              <Bell aria-hidden="true" />
              Pengingat mendatang
            </h2>
            <button type="button" className="textLink" onClick={() => go("/notifikasi")}>
              Kelola ({center.unread} baru)
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
          <div className="scheduleList">
            {center.pending.slice(0, 3).map((r) => (
              <button key={r.id} type="button" onClick={() => go("/notifikasi")}>
                <span className="scheduleTitle">
                  <strong>{kinds[r.kind]}</strong>
                  <small>
                    {center.list.find((t) => t.key === r.target)?.title ?? "Menunggu katalog"}
                  </small>
                </span>
                <time dateTime={r.dueAt} className="num">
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
          </div>
        </section>
      )}

      {!empty && (
        <div className="homeGrid">
          <section className="homeCard deadlines">
            <div className="sectionRow">
              <h2>
                <Clock3 aria-hidden="true" />
                Tenggat pendaftaran
              </h2>
              <button type="button" className="textLink" onClick={() => go("/jelajah")}>
                Cari lainnya <ArrowRight aria-hidden="true" />
              </button>
            </div>
            {status === "error" ? (
              <div role="alert" className="inlineAlert">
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
                <CalendarCheck aria-hidden="true" />
                <h3>Belum ada tenggat dekat</h3>
                <p>
                  Lowongan tersimpan dan lamaran tahap Persiapan akan muncul di sini saat tenggatnya
                  mendekat.
                </p>
                <button type="button" className="lightAction" onClick={() => go("/jelajah")}>
                  Jelajahi lowongan <ArrowRight aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
          <div className="homeSide">
            {savedQueue.length > 0 && (
              <section className="homeCard savedQueue">
                <div className="sectionRow">
                  <h2>
                    <Bookmark aria-hidden="true" />
                    Siap ditindaklanjuti
                  </h2>
                  <button type="button" className="textLink" onClick={() => go("/tersimpan")}>
                    Semua <ArrowRight aria-hidden="true" />
                  </button>
                </div>
                <p className="cardHint">
                  Lowongan tersimpan belum dianggap lamaran hingga kamu mulai menyiapkannya.
                </p>
                {savedQueue.map((j) => (
                  <button
                    type="button"
                    key={j.id}
                    className="queueRow"
                    onClick={() => go(`/lowongan/${j.id}`, false, true)}
                  >
                    <Logo j={j} />
                    <span className="roleName">
                      <strong>{j.title}</strong>
                      <small>
                        {j.company} · {j.mode}
                      </small>
                    </span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </section>
            )}
            <section className="homeCard updates">
              <h2>
                <History aria-hidden="true" />
                Perubahan tahap
              </h2>
              {!recent.length && (
                <p className="cardHint">
                  Riwayat muncul setelah kamu mencatat atau memperbarui lamaran.
                </p>
              )}
              {recent.map((event) => (
                <button
                  type="button"
                  key={`${event.id}:${event.seq}`}
                  onClick={() => go(`/lamaran/${event.id}`)}
                >
                  <span className="roleName">
                    <small className="updateStage">
                      {stages[event.stage]} · {date(event.at)}
                    </small>
                    <strong>{event.title}</strong>
                    <small>{event.company}</small>
                  </span>
                  <ChevronRight aria-hidden="true" />
                </button>
              ))}
            </section>
          </div>
        </div>
      )}

      <section className="homeCard highlights">
        <div className="sectionRow">
          <h2>
            <Compass aria-hidden="true" />
            {empty ? "Lowongan pilihan untuk memulai" : "Jelajahi peluang lainnya"}
          </h2>
          <button type="button" className="textLink" onClick={() => go("/jelajah")}>
            Lihat semua ({jobs.length || 18}) <ArrowRight aria-hidden="true" />
          </button>
        </div>
        {status === "loading" ? (
          <p role="status">Memuat lowongan…</p>
        ) : status === "error" ? (
          <div role="alert" className="inlineAlert">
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
                className="highlightCard"
                key={j.id}
                onClick={() => go(`/lowongan/${j.id}`, false, true)}
              >
                <JobCover src={j.coverImage} field={j.field} company={j.company} size="compact" />
                <div className="highlightInner">
                  <div className="highlightTop">
                    <Logo j={j} />
                    <span className="highlightMeta">
                      <strong>{j.title}</strong>
                      <small>
                        {j.company} · {j.city}
                      </small>
                    </span>
                  </div>
                  <div className="highlightInfo">
                    <span className="num">{money(j)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{j.mode}</span>
                  </div>
                  <div className="highlightFoot">
                    <Due j={j} />
                    <ChevronRight aria-hidden="true" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p>Belum ada lowongan terbuka di halaman pertama.</p>
        )}
      </section>

      <section className="workspaceQuickGrid" aria-label="Akses cepat ruang kerja">
        <button type="button" className="quickTile" onClick={() => go("/dokumen")}>
          <Files aria-hidden="true" />
          <span>
            <strong>Dokumen & CV</strong>
            <small>Kelola versi PDF untuk tiap lamaranmu</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className="quickTile" onClick={() => go("/panduan")}>
          <BookOpen aria-hidden="true" />
          <span>
            <strong>Panduan mahasiswa</strong>
            <small>Alur pendaftaran, dokumen, dan FAQ</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className="quickTile" onClick={() => go("/masuk")}>
          <UserRound aria-hidden="true" />
          <span>
            <strong>Akun mahasiswa</strong>
            <small>Buka halaman masuk dan status ruang kerja</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
      </section>

      <div className="portalLinks">
        <a href="/kampus">
          Portal kampus <ArrowRight aria-hidden="true" />
        </a>
        <a href="/mitra">
          Portal mitra <ArrowRight aria-hidden="true" />
        </a>
        <a href="/simulasi-internal">
          Simulasi lamaran internal <ArrowRight aria-hidden="true" />
        </a>
      </div>
      <p className="homeFoot">
        Data contoh ·{" "}
        {temporary()
          ? "Data lamaran hilang saat dimuat ulang."
          : "Pilihan hanya tersimpan di tab ini."}{" "}
        Tanggal mengikuti jam perangkat dalam WIB.
      </p>
    </main>
  );
}
