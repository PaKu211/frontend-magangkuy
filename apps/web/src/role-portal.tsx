import { roleLabels } from "@mk/contracts/publishing";
import { useEffect, useState } from "react";
import CampusReports from "./campus-reports";
import ListingWorkspace from "./listing-workspace";
import { PersonalClientError, readAccess, sessionChanged } from "./personal-client";
import "./publishing.css";

type Access = Awaited<ReturnType<typeof readAccess>>;
const roleContent = {
  student: {
    title: "Portal siswa / mahasiswa",
    description: "Temukan peluang, kelola profil, dan ikuti lamaran milikmu.",
    links: [
      [
        "/ruang-kerja",
        "Profil dan ruang kerja",
        "Periksa profil, dokumen dan status layanan akun.",
      ],
      [
        "/akun/mahasiswa",
        "Lamaran akun saya",
        "Lihat pengajuan internal yang tersimpan pada akun.",
      ],
      ["/jelajah", "Jelajahi lowongan", "Bandingkan peluang sebelum memutuskan mendaftar."],
    ],
    boundary:
      "Catatan dan berkas pribadi tidak dibagikan kepada perusahaan tanpa pengajuan yang disetujui.",
  },
  campus_admin: {
    title: "Portal admin kampus",
    description: "Terbitkan informasi kampus dan atur akses perekrut sesuai penugasan.",
    links: [
      [
        "/publikasi",
        "Pengumuman, lowongan dan mitra",
        "Daftarkan mitra tanpa akun dan terbitkan lowongan dengan tautan pendaftaran.",
      ],
    ],
    boundary:
      "Akses terbatas pada kampus dengan keanggotaan aktif. Tindakan administratif memerlukan MFA; catatan mahasiswa tetap privat.",
  },
  company: {
    title: "Portal perusahaan",
    description: "Tinjau lowongan dan kandidat yang secara eksplisit ditugaskan kepadamu.",
    links: [
      [
        "/akun/mitra",
        "Lowongan dan kandidat saya",
        "Hanya posisi dengan penugasan aktif; pencabutan penugasan menghentikan akses.",
      ],
    ],
    boundary:
      "Tidak dapat melihat seluruh mahasiswa, catatan pribadi, atau kandidat perusahaan lain. Akun perusahaan tidak wajib untuk lowongan titipan kampus.",
  },
} as const;

export default function RolePortal() {
  const [access, setAccess] = useState<Access | null>(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit reload rechecks membership
  useEffect(() => {
    const controller = new AbortController();
    setAccess(null);
    setError("");
    const invalidate = () => {
      controller.abort();
      setAccess(null);
      setError("Sesi berubah. Muat ulang untuk memeriksa hak akses akun yang aktif.");
    };
    window.addEventListener(sessionChanged, invalidate);
    void readAccess(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setAccess(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof PersonalClientError && e.kind === "session"
              ? "Masuk terlebih dahulu untuk membuka portal akun."
              : "Hak akses akun belum tersedia. Coba lagi atau hubungi pengelola.",
          );
      });
    return () => {
      controller.abort();
      window.removeEventListener(sessionChanged, invalidate);
    };
  }, [revision]);
  function clear() {
    setAccess(null);
    setError("Akses berakhir. Periksa kembali sesi dan MFA.");
  }
  const role = access?.role;
  const content = role ? roleContent[role] : null;
  const campuses = access?.memberships.filter((m) => m.role === "campus_admin") ?? [];
  const hasScope =
    role === "student" ||
    (role === "campus_admin"
      ? campuses.length > 0
      : access?.memberships.some((m) => m.role === "recruiter"));
  return (
    <main className="wrap publishingPage">
      <nav aria-label="Navigasi portal">
        <a href="/beranda">Beranda publik</a>
        <a href="/pengumuman">Pengumuman</a>
        <a href="/masuk">Kelola akun</a>
      </nav>
      <h1>{content?.title ?? "Portal akun"}</h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <a href="/masuk">Masuk ke akun</a>
          <button type="button" onClick={() => refresh((v) => v + 1)}>
            Muat ulang hak akses
          </button>
        </>
      ) : !access ? (
        <p role="status">Memeriksa peran dan keanggotaan…</p>
      ) : !content || !role ? (
        <>
          <p>
            Peran akun belum ditetapkan. Pengelola perlu menetapkan peran dan keanggotaan yang
            sesuai.
          </p>
          <a href="/jelajah">Jelajahi lowongan publik</a>
        </>
      ) : (
        <>
          <p>
            Peran: <strong>{roleLabels[role]}</strong>
          </p>
          <p>{content.description}</p>
          {!hasScope ? (
            <p role="status">
              Keanggotaan aktif belum tersedia untuk peran ini. Hubungi pengelola; memilih peran
              saja tidak memberikan akses.
            </p>
          ) : (
            <>
              {role === "campus_admin" && !access.mfa && (
                <p role="status">
                  Verifikasi MFA terbaru diperlukan sebelum menerbitkan atau mengubah penugasan.
                </p>
              )}
              {role === "company" && import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true" && (
                <ListingWorkspace key={access.userId} userId={access.userId} clear={clear} />
              )}
              <div className="portalCards">
                {content.links.map(([href, title, description]) => (
                  <section className="announcement" key={href}>
                    <h2>
                      <a href={href}>{title}</a>
                    </h2>
                    <p>{description}</p>
                  </section>
                ))}
                {role === "campus_admin" &&
                  campuses.map((campus, i) => (
                    <section className="announcement" key={campus.orgId}>
                      <h2>
                        <a href={`/akun/kampus/${campus.orgId}`}>
                          Penugasan perekrut · kampus {i + 1}
                        </a>
                      </h2>
                      <p>
                        Berikan atau cabut akses posisi tertentu, bukan akses seluruh data
                        mahasiswa.
                      </p>
                      {access.mfa && import.meta.env.VITE_INTERNAL_DEMO_ENABLED === "true" && (
                        <ListingWorkspace
                          userId={access.userId}
                          campus={campus.orgId}
                          clear={clear}
                        />
                      )}
                      {access.mfa && import.meta.env.VITE_CAMPUS_REPORTS_ENABLED === "true" && (
                        <CampusReports campus={campus.orgId} userId={access.userId} clear={clear} />
                      )}
                    </section>
                  ))}
              </div>
            </>
          )}
          <aside>
            <h2>Batas akses</h2>
            <p>{content.boundary}</p>
            <p>
              Ketersediaan modul bergantung pada konfigurasi layanan. Data contoh di beranda dan
              tracker lokal belum menjadi data akun.
            </p>
          </aside>
          <button type="button" onClick={() => refresh((v) => v + 1)}>
            Muat ulang hak akses
          </button>
        </>
      )}
    </main>
  );
}
