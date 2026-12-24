import { useEffect, useRef, useState } from "react";
import {
  campusReports,
  PersonalClientError,
  readCampusSummary,
  resolveIssue,
} from "./personal-client";

export default function CampusReports({
  campus,
  userId,
  clear,
}: {
  campus: string;
  userId: string;
  clear: () => void;
}) {
  const [reports, show] = useState<Awaited<ReturnType<typeof campusReports>>["reports"] | null>(
    null,
  );
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [summary, setSummary] = useState("");
  async function count(range: unknown) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    setSummary("");
    try {
      const { participantCount } = await readCampusSummary(
        userId,
        campus,
        range,
        controller.signal,
      );
      if (!controller.signal.aborted)
        setSummary(
          participantCount === null
            ? "Jumlah tidak ditampilkan untuk kelompok di bawah lima orang."
            : `${participantCount} mahasiswa unik mengajukan lamaran internal.`,
        );
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof PersonalClientError && ["access", "session"].includes(error.kind)) {
        clear();
        return;
      }
      setSummary("Periksa periode dan hak akses kampus.");
    } finally {
      pending.current = null;
      wait(false);
    }
  }
  async function update(decision?: { id: string; version: number; reason: string }) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    say("");
    try {
      if (decision)
        await resolveIssue(
          userId,
          decision.id,
          decision.version,
          decision.reason,
          controller.signal,
        );
      const queue = await campusReports(userId, campus, controller.signal);
      if (controller.signal.aborted) return;
      show(queue.reports);
      say(decision ? "Keputusan tercatat." : "Antrean diperbarui.");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof PersonalClientError && ["access", "session"].includes(error.kind)) {
        clear();
        return;
      }
      show(null);
      say(
        "Antrean belum dapat dikonfirmasi. Periksa akses dan verifikasi dua langkah, lalu muat ulang.",
      );
    } finally {
      pending.current = null;
      wait(false);
    }
  }
  return (
    <section aria-label="Moderasi laporan">
      <h3>Peserta magang</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void count(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <label>
          Mulai (UTC)
          <input type="date" name="from" required disabled={busy} />
        </label>
        <label>
          Sampai (UTC)
          <input type="date" name="to" required disabled={busy} />
        </label>
        <button type="submit" disabled={busy}>
          Hitung pelamar unik
        </button>
        <p role="status">{summary}</p>
      </form>
      <h3>Laporan lowongan</h3>
      <button type="button" disabled={busy} onClick={() => void update()}>
        Muat laporan terbuka
      </button>
      <p role="status">{message}</p>
      {reports?.length === 0 && <p>Tidak ada laporan terbuka.</p>}
      {reports?.map((r) => (
        <article key={`${r.id}:${r.version}`}>
          <h4>{r.category}</h4>
          <p>Referensi lowongan: {r.listingId}</p>
          <p>{r.details}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void update({
                id: r.id,
                version: r.version,
                reason: String(new FormData(e.currentTarget).get("reason")),
              });
            }}
          >
            <label>
              Hasil pemeriksaan
              <textarea required name="reason" maxLength={600} disabled={busy} />
            </label>
            <p>Menutup laporan tidak otomatis mencabut lowongan.</p>
            <button type="submit" disabled={busy}>
              Selesaikan laporan
            </button>
          </form>
        </article>
      ))}
    </section>
  );
}
