import type { Job } from "@mk/contracts/catalog";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  FileLock2,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import AccountJourney from "./account-journey";
import { listingRoute } from "./listing-route";
import { PersonalClientError, readWorkspace, sessionChanged } from "./personal-client";
import PrivateDocuments from "./private-documents";
import ProfileEditor from "./profile-editor";
import "./workspace.css";

const PrivacyActions = lazy(() => import("./privacy-actions"));

type WorkspaceData = Awaited<ReturnType<typeof readWorkspace>>;

type Props = {
  enabled?: boolean;
  selected: Job | undefined;
  requestedId: string | undefined;
  catalogStatus: "loading" | "error" | "ready";
  retryCatalog: () => void;
};

export default function Workspace({
  selected,
  requestedId,
  catalogStatus,
  retryCatalog,
  enabled = import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED === "true",
}: Props) {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [state, setState] = useState<"paused" | "loading" | "ready" | "signed-out" | "error">(
    enabled ? "loading" : "paused",
  );
  const [retry, refresh] = useState(0);
  const active = useRef<AbortController | null>(null);

  function invalidate() {
    active.current?.abort();
    setData(null);
    setState("signed-out");
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit retry restarts the private reads
  useEffect(() => {
    if (!enabled) {
      setData(null);
      setState("paused");
      return;
    }
    async function load() {
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      setState("loading");
      setData(null);
      if (document.hidden) return;
      try {
        const result = await readWorkspace(controller.signal);
        if (controller.signal.aborted) return;
        setData(result);
        setState("ready");
      } catch (error) {
        if (!controller.signal.aborted)
          setState(
            error instanceof PersonalClientError && ["session", "access"].includes(error.kind)
              ? "signed-out"
              : "error",
          );
      }
    }
    function changed() {
      active.current?.abort();
      setData(null);
      setState("signed-out");
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) void load();
    }
    void load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener(sessionChanged, changed);
    window.addEventListener("pagehide", changed);
    window.addEventListener("pageshow", restored);
    return () => {
      active.current?.abort();
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener(sessionChanged, changed);
      window.removeEventListener("pagehide", changed);
      window.removeEventListener("pageshow", restored);
    };
  }, [enabled, retry]);

  return (
    <main className="wrap workspace" aria-labelledby="workspace-title">
      <p className="eyebrow">RUANG MAHASISWA · ITTS</p>
      <h1 id="workspace-title">Satu ruang untuk perjalanan magangmu</h1>
      <p className="workspaceLead">
        {import.meta.env.MODE === "account"
          ? "Kelola profil, simpan lowongan, dan catat perkembangan lamaran eksternalmu. Catatan ini tidak dikirim ke perusahaan."
          : "Simpan progres, siapkan dokumen, kirim lamaran ke mitra, lalu pantau statusnya dari akunmu."}
      </p>
      <a className="workspaceGuide" href="/panduan">
        Baru mulai? Baca panduan mahasiswa <ArrowRight size={16} aria-hidden="true" />
      </a>

      {state === "paused" && (
        <section className="workspaceNotice" aria-labelledby="account-state-title">
          <KeyRound aria-hidden="true" />
          <div>
            {import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ? (
              <>
                <h2 id="account-state-title">Ruang kerja pribadi tersedia terpisah</h2>
                <p>
                  Masuk dengan email terverifikasi untuk menyimpan progres. Data simulasi di tab ini
                  tidak dipindahkan ke akun.
                </p>
                <a href="https://magangkuy-accounts.mlar.workers.dev/ruang-kerja">Masuk ke akun</a>
              </>
            ) : (
              <>
                <h2 id="account-state-title">Akun mahasiswa belum dibuka</h2>
                <p>
                  Koneksi identitas masih ditunda. Tidak ada data pribadi yang disimpan atau dikirim
                  dari halaman ini. Clerk, penyimpanan dokumen dan pengiriman lamaran belum aktif.
                </p>
              </>
            )}
          </div>
        </section>
      )}
      {state === "signed-out" && (
        <section className="workspaceNotice" role="status">
          <KeyRound aria-hidden="true" />
          <div>
            <h2>Sesi akun tidak tersedia</h2>
            <p>
              Sesi berakhir atau akun berubah. Data pribadi telah ditutup.
              {requestedId
                ? " Masuk kembali untuk melanjutkan dari lowongan ini."
                : " Masuk kembali untuk membuka ruang kerja."}
            </p>
            <a href={listingRoute("/masuk", requestedId)}>Masuk ke akun</a>
            <button type="button" onClick={() => refresh((value) => value + 1)}>
              Periksa sesi kembali
            </button>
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

      {state !== "ready" && (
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
      )}

      {state === "ready" && data && (
        <div className="workspaceAccount">
          {active.current && (
            <ProfileEditor
              key={`${data.profile.data.id}:${retry}`}
              profile={data.profile}
              signal={active.current.signal}
              invalidate={invalidate}
            />
          )}
          <aside className="workspaceSummary" aria-label="Ringkasan akun">
            <h2>Perjalanan di akunmu</h2>
            {requestedId && !selected && (
              <div role="status">
                {catalogStatus === "error" ? (
                  <>
                    <p>Lowongan pilihanmu gagal dimuat.</p>
                    <button type="button" onClick={retryCatalog}>
                      Muat ulang lowongan
                    </button>
                  </>
                ) : catalogStatus === "loading" ? (
                  <p>Memuat lowongan pilihanmu…</p>
                ) : (
                  <p>Lowongan pilihanmu tidak tersedia di katalog.</p>
                )}
              </div>
            )}
            {active.current && (
              <AccountJourney
                data={data}
                selected={selected}
                signal={active.current.signal}
                invalidate={invalidate}
              />
            )}
            <h3>Dokumen privat</h3>
            {data.documents && active.current ? (
              <PrivateDocuments
                userId={data.profile.data.id}
                documents={data.documents.items}
                signal={active.current.signal}
                invalidate={invalidate}
              />
            ) : (
              <p>
                Layanan dokumen belum tersedia. Unggahan tetap ditutup sampai penyimpanan dan
                pemindai siap.
              </p>
            )}
            <button type="button" onClick={() => refresh((value) => value + 1)}>
              Perbarui ringkasan
            </button>
          </aside>
        </div>
      )}

      <section className="privacyCard">
        <div>
          <h2>Privasi dan pemulihan akun</h2>
          <p>Ekspor, penghapusan dan pemulihan harus menggunakan sesi terverifikasi.</p>
        </div>
        {state === "ready" &&
        data &&
        active.current &&
        import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ? (
          <Suspense fallback={<p role="status">Memuat privasi akun…</p>}>
            <PrivacyActions
              userId={data.profile.data.id}
              signal={active.current.signal}
              invalidate={invalidate}
            />
          </Suspense>
        ) : (
          <div className="privacyActions">
            <button type="button" disabled aria-disabled="true">
              Ekspor data — belum tersedia
            </button>
            <button type="button" disabled aria-disabled="true">
              Hapus akun — belum tersedia
            </button>
          </div>
        )}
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
