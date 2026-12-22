import { dashboard, nextMidnight } from "@mk/contracts/dashboard";
import {
  csv,
  current,
  duplicate,
  type Entry,
  revise,
  type Stage,
  stages,
  transitions,
  wib,
} from "@mk/contracts/tracker";
import { ArrowUpRight, CalendarDays, Download, Monitor, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { calendar, channel, deviceRows, download } from "./device-store";
import { ExternalForm, Source } from "./external";
import { date, Modal } from "./panels";
import "./planner.css";

function check(rows: Entry[], entry: Entry) {
  if (!rows.some((r) => r.id === entry.id && r.version === entry.version))
    throw Error("Catatan berubah di tab lain. Buka lagi versi terbaru.");
}
const group = (r: Entry) =>
  current(r) === "preparing" ? 1 : transitions[current(r)].length ? 2 : 3;
function deadline(r: Entry) {
  return current(r) === "preparing" && r.external?.closesAt
    ? Date.parse(r.external.closesAt)
    : Infinity;
}
type Choice = { row: Entry; stage: Stage | "delete" };
export default function Planner({ connected = false }: { connected?: boolean }) {
  const [rows, setRows] = useState<Entry[]>();
  const [error, fail] = useState("");
  const [message, say] = useState("");
  const [filter, select] = useState(0);
  const [search, query] = useState("");
  const [edit, setEdit] = useState<Entry | "new">();
  const [choice, confirm] = useState<Choice>();
  const [now, tick] = useState(Date.now);
  const [retry, reload] = useState(0);
  const bus = useRef<BroadcastChannel | null>(null);
  const [busy, wait] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry reopens the local database
  useEffect(() => {
    let active = true;
    const sync = () => {
      deviceRows()
        .then((data) => {
          if (active) setRows(data);
        })
        .catch(() => {
          if (active) {
            setRows(undefined);
            fail("Daftar tidak bisa dibaca. Periksa izin penyimpanan browser.");
          }
        });
    };
    const timer = setTimeout(() => tick(Date.now()), Math.max(1, nextMidnight(now) - Date.now()));
    if (typeof BroadcastChannel !== "undefined") {
      bus.current = new BroadcastChannel(channel);
      bus.current.onmessage = sync;
    }
    sync();
    window.addEventListener("focus", sync);
    return () => {
      active = false;
      clearTimeout(timer);
      bus.current?.close();
      bus.current = null;
      window.removeEventListener("focus", sync);
    };
  }, [retry, now]);
  function show(data: Entry[], text: string) {
    setRows(data);
    fail("");
    say(text);
    bus.current?.postMessage("updated");
  }
  function form(target?: Entry | "new") {
    setEdit(target);
    say("");
    fail("");
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const h = document.querySelector("main h1");
      if (h instanceof HTMLElement) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    });
  }
  if (edit) {
    const row = edit === "new" ? undefined : edit;
    return (
      <ExternalForm
        row={row}
        cancel={() => form()}
        saved={() => {
          form();
          select(0);
          query("");
          say("Catatan tersimpan di perangkat ini.");
        }}
        device={async (entry, draft, confirmed) => {
          let other: Entry | undefined;
          const data = await deviceRows((list) => {
            if (row) check(list, row);
            const match = duplicate(list, draft, row?.id);
            if (match && match.id !== confirmed) {
              other = match;
              return list;
            }
            return [entry, ...list.filter((r) => r.id !== entry.id)];
          });
          if (!other) show(data, "");
          return other;
        }}
      />
    );
  }
  async function apply({ row, stage }: Choice) {
    wait(true);
    try {
      const data = await deviceRows((list) => {
        check(list, row);
        if (stage === "delete") return list.filter((r) => r.id !== row.id);
        return [
          revise(row, row.version, { type: "stage", stage }, new Date().toISOString()),
          ...list.filter((r) => r.id !== row.id),
        ];
      });
      show(data, stage === "delete" ? "Catatan dihapus." : `Tahap tercatat · ${stages[stage]}`);
      select(0);
    } catch (e) {
      fail((e as Error).message);
      reload((n) => n + 1);
    } finally {
      confirm(undefined);
      wait(false);
    }
  }
  const list = rows ?? [];
  const visible = list
    .filter(
      (r) =>
        (!filter || group(r) === filter) &&
        [r.title, r.company].some((s) => s.toLowerCase().includes(search.trim().toLowerCase())),
    )
    .sort((a, b) => {
      const order = (r: Entry) => (deadline(r) <= now ? Number.MAX_VALUE : deadline(r));
      return order(a) - order(b);
    });
  const agenda = dashboard(list, [], [], now);
  const next = agenda.today[0] ?? agenda.upcoming[0];
  return (
    <main className="wrap planner">
      <section className="planHero">
        <div>
          <small>
            <Monitor /> RUANG KERJA · PERANGKAT INI
          </small>
          <h1>{list.length ? "Agenda lamaranmu" : "Kelola lamaran magangmu"}</h1>
          <p>
            {next
              ? `${next.title} di ${next.company} ditutup ${next.offset === 0 ? "hari ini" : next.offset === 1 ? "besok" : `${next.offset} hari lagi`} (WIB).`
              : list.length
                ? "Perbarui tahap setelah menerima kabar dari perusahaan."
                : "Catat lowongan dari MagangHub atau situs karier lain. Pantau tenggat dan hasil seleksi dalam satu daftar."}
          </p>
          <div className="planActions">
            <button type="button" disabled={!rows} onClick={() => form("new")}>
              <Plus />
              Tambah lowongan
            </button>
            <a href="https://maganghub.kemnaker.go.id/" target="_blank" rel="noopener noreferrer">
              Buka MagangHub <ArrowUpRight />
            </a>
          </div>
        </div>
        <ol>
          {["Persiapan", "Dalam proses", "Selesai"].map((s, i) => (
            <li key={s}>
              <span>{s}</span>
              <strong>{list.filter((r) => group(r) === i + 1).length}</strong>
            </li>
          ))}
        </ol>
      </section>
      <p className="planInfo">
        Daftar tersimpan di profil browser ini dan bisa dibaca siapa pun yang menggunakannya.
        Menghapus data situs akan menghapus daftar. Lamaran dikirim melalui situs asal. Status kamu
        catat sendiri.
      </p>
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              fail("");
              reload((n) => n + 1);
            }}
          >
            Coba lagi
          </button>
        </p>
      )}
      <p role="status">{message || (!rows && !error ? "Memuat daftar…" : "")}</p>
      {rows && !list.length && (
        <section className="planEmpty">
          <CalendarDays />
          <h2>Belum ada lowongan</h2>
          <p>
            Salin teks lowongan, lalu pilih Tambah lowongan untuk mengisi formulir atau menempelkan
            teksnya. Tenggat terdekat akan muncul di atas.
          </p>
        </section>
      )}
      {!!list.length && (
        <>
          <div className="planTools">
            <h2>Lowongan saya ({visible.length})</h2>
            <button
              type="button"
              onClick={() => download(csv(list), "lamaran.csv", "text/csv;charset=utf-8")}
            >
              <Download />
              Ekspor semua ke CSV
            </button>
          </div>
          <div className="planTools">
            <input
              type="search"
              placeholder="Cari posisi atau perusahaan"
              aria-label="Cari posisi atau perusahaan"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label="Kelompok tahap"
              value={filter}
              onChange={(e) => select(Number(e.target.value))}
            >
              {["Semua tahap", "Persiapan", "Dalam proses", "Selesai"].map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {!visible.length && (
            <p>
              Tidak ada posisi yang cocok.{" "}
              <button
                type="button"
                onClick={() => {
                  query("");
                  select(0);
                }}
              >
                Reset pencarian
              </button>
            </p>
          )}
          {visible.map((r) => (
            <section className="planRow" key={r.id} aria-label={r.title}>
              <div>
                <span>{stages[current(r)]}</span>
                <h3>{r.title}</h3>
                <p>{r.company}</p>
              </div>
              <Source row={r} edit={() => form(r)} />
              <details>
                <summary>Riwayat dan catatan</summary>
                <ol>
                  {r.history.map((h) => (
                    <li key={h.seq}>
                      {stages[h.stage]} · {date(h.at)} WIB
                    </li>
                  ))}
                </ol>
                {r.notes.map((n) => (
                  <p key={n.id}>{n.body}</p>
                ))}
              </details>
              <div className="planActions">
                {Number.isFinite(deadline(r)) && deadline(r) > now && (
                  <button
                    type="button"
                    onClick={() => calendar(r, wib(new Date(deadline(r) - 1).toISOString()))}
                  >
                    <CalendarDays />
                    Unduh tenggat (.ics)
                  </button>
                )}
                {transitions[current(r)].length > 0 && (
                  <select
                    value=""
                    aria-label={`Catat tahap ${r.title}`}
                    onChange={(e) => confirm({ row: r, stage: e.target.value as Stage })}
                  >
                    <option value="" disabled>
                      Catat tahap baru
                    </option>
                    {transitions[current(r)].map((s) => (
                      <option key={s} value={s}>
                        {stages[s]}
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" onClick={() => confirm({ row: r, stage: "delete" })}>
                  Hapus
                </button>
              </div>
            </section>
          ))}
        </>
      )}
      {connected ? (
        <p className="planInfo">Agenda ini hanya disimpan di perangkat dan terpisah dari akun.</p>
      ) : (
        <p className="planInfo">
          Akun mahasiswa belum dibuka. Daftar ini terpisah dari katalog dan lamaran contoh.{" "}
          <a href="/beranda">Buka simulasi kampus</a>
        </p>
      )}{" "}
      {choice && (
        <Modal
          title={
            choice.stage === "delete" ? "Hapus catatan?" : `Catat sebagai ${stages[choice.stage]}?`
          }
          close={() => {
            if (!busy) confirm(undefined);
          }}
        >
          <div className="panelbody">
            <strong>
              {choice.row.title} · {choice.row.company}
            </strong>
            <p>
              {choice.stage === "delete"
                ? "Riwayat dan catatan posisi ini akan dihapus permanen dari perangkat."
                : "Pastikan tahap sesuai dengan hasil di situs asal. Perubahan ini hanya dicatat di perangkat dan tidak dikirim ke perusahaan."}
            </p>
            {choice.stage !== "delete" && !transitions[choice.stage].length && (
              <p>Tahap akhir ini tidak dapat diubah lagi.</p>
            )}
            <button type="button" disabled={busy} onClick={() => confirm(undefined)}>
              Batal
            </button>
            <button type="button" disabled={busy} className="primary" onClick={() => apply(choice)}>
              {choice.stage === "delete" ? "Hapus permanen" : "Simpan tahap"}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
