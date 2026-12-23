import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  FileLock2,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { privateRequest, SessionClientError } from "./session-client";
import { useLocalAuth } from "./session-context";
import "./workspace.css";

const AuthControls = import.meta.env.DEV
  ? lazy(() => import("./auth").then((module) => ({ default: module.AuthControls })))
  : () => null;

declare global {
  interface Window {
    magangkuySession?: () => Promise<string | null>;
  }
}

type WorkspaceData = {
  applications: Array<{ id: string; title: string; status: string }>;
  documents: Array<{ id: string; kind: string; state: string }>;
};

type Props = { enabled?: boolean };

export default function Workspace({
  enabled = import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED === "true",
}: Props) {
  const auth = useLocalAuth();
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [state, setState] = useState<"paused" | "loading" | "ready" | "signed-out" | "error">(
    "paused",
  );
  const [retry, refresh] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit retry restarts the private reads
  useEffect(() => {
    if (!enabled) {
      setState("paused");
      return;
    }
    const controller = new AbortController();
    async function load() {
      setState("loading");
      setData(null);
      try {
        const [apps, docs] = await Promise.all([
          privateRequest(
            "applications?kind=internal",
            window.magangkuySession,
            fetch,
            controller.signal,
          ),
          privateRequest("documents", window.magangkuySession, fetch, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setData({ applications: apps.items ?? [], documents: docs.items ?? [] });
        setState("ready");
      } catch (error) {
        if (!controller.signal.aborted)
          setState(
            error instanceof SessionClientError && error.kind === "session"
              ? "signed-out"
              : "error",
          );
      }
    }
    void load();
    return () => controller.abort();
  }, [enabled, retry]);

  return (
    <main className="wrap workspace" aria-labelledby="workspace-title">
      <p className="eyebrow">RUANG MAHASISWA</p>
      <h1 id="workspace-title">Satu ruang untuk perjalanan magangmu</h1>
      <p className="workspaceLead">
        Simpan progres, siapkan dokumen, kirim lamaran ke mitra, lalu pantau statusnya dari akunmu.
      </p>
      <Suspense fallback={<p role="status">Memuat kontrol login lokal…</p>}>
        <AuthControls />
      </Suspense>

      {state === "paused" && !auth.enabled && (
        <section className="workspaceNotice" aria-labelledby="account-state-title">
          <KeyRound aria-hidden="true" />
          <div>
            <h2 id="account-state-title">Akun mahasiswa belum dibuka</h2>
            <p>
              Koneksi identitas masih ditunda. Tidak ada data pribadi yang disimpan atau dikirim
              dari halaman ini. Clerk, penyimpanan dokumen dan pengiriman lamaran belum aktif.
            </p>
          </div>
        </section>
      )}
      {state === "signed-out" && auth.enabled && (
        <section className="workspaceNotice" role="status">
          <KeyRound aria-hidden="true" />
          <div>
            <h2>Sesi akun tidak tersedia</h2>
            <p>Masuk belum bisa dilakukan. Tidak ada perubahan yang dikirim.</p>
          </div>
        </section>
      )}
      {state === "loading" && (
        <p className="workspaceState" role="status" aria-busy="true">
          Memuat ruang kerja…
        </p>
      )}
      {state === "error" && (
        <section className="workspaceNotice" role="alert">
          <ShieldAlert aria-hidden="true" />
          <div>
            <h2>Ruang kerja tidak dapat dimuat</h2>
            <p>Belum ada perubahan yang dikirim. Coba lagi setelah sesi dan layanan tersedia.</p>
            <button type="button" onClick={() => refresh((value) => value + 1)}>
              Coba lagi
            </button>
          </div>
        </section>
      )}

      <section className="workspaceGrid" aria-label="Tahap ruang kerja">
        <article>
          <span className="stepIcon">
            <BadgeCheck aria-hidden="true" />
          </span>
          <h2>1. Lengkapi profil</h2>
          <p>Atur nama tampilan, program studi dan zona waktu pada akunmu.</p>
          <span className="workspaceStatus">Menunggu koneksi akun</span>
        </article>
        <article>
          <span className="stepIcon">
            <FileLock2 aria-hidden="true" />
          </span>
          <h2>2. Siapkan dokumen</h2>
          <p>Versi dokumen disimpan privat dan diperiksa sebelum dapat dilampirkan.</p>
          <span className="workspaceStatus">Storage dan pemindai belum aktif</span>
        </article>
        <article>
          <span className="stepIcon">
            <BriefcaseBusiness aria-hidden="true" />
          </span>
          <h2>3. Kirim lamaran</h2>
          <p>Persetujuan menampilkan mitra penerima dan versi dokumen yang akan dibagikan.</p>
          <span className="workspaceStatus">Belum dikirim ke mitra</span>
        </article>
      </section>

      {state === "ready" && data && (
        <section className="workspaceSummary" aria-live="polite">
          <h2>Ringkasan akun</h2>
          <p>
            {data.applications.length} lamaran internal · {data.documents.length} dokumen
          </p>
          {!data.applications.length && <p>Belum ada lamaran internal di akun ini.</p>}
          {!data.documents.length && <p>Belum ada dokumen pada akun ini.</p>}
        </section>
      )}

      <section className="privacyCard">
        <div>
          <h2>Privasi dan pemulihan akun</h2>
          <p>Ekspor, penghapusan dan pemulihan harus menggunakan sesi terverifikasi.</p>
        </div>
        <div className="privacyActions">
          <button type="button" disabled aria-disabled="true">
            Ekspor data — belum tersedia
          </button>
          <button type="button" disabled aria-disabled="true">
            Hapus akun — belum tersedia
          </button>
        </div>
      </section>

      <a className="workspaceReturn" href="/beranda">
        Coba ruang contoh <ArrowRight aria-hidden="true" />
      </a>
      <p className="workspaceFootnote">
        Ruang contoh menyimpan data di tab browser. Aktivitas di sana bukan lamaran resmi dan tidak
        tersinkronisasi ke akun.
      </p>
    </main>
  );
}
