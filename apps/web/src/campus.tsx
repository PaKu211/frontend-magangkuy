import { type CampusAction, campusView, moderate } from "@mk/contracts/campus";
import { type Actor, Denied, states } from "@mk/contracts/partner";
import { ArrowLeft, Mountain, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Modal } from "./panels";
import { readLab, saveCampus } from "./partner-store";
import "./partner.css";
import "./campus.css";

const admin: Actor = {
  id: "admin-contoh",
  role: "moderator",
  campusAdmin: true,
  mfa: true,
  memberships: [],
  campus: "campus",
  docs: [],
};
const tabs = ["Lowongan", "Perekrut", "Pengaduan", "Mitra", "Anggota", "Audit"] as const;
const labels: Record<string, string> = {
  granted: "Akses diberikan",
  revoked: "Akses dicabut",
  verified: "Terverifikasi",
  unverified: "Belum diverifikasi",
  suspended: "Ditangguhkan",
  active: "Aktif",
  resolved: "Selesai",
  ...states,
};
function load() {
  try {
    return campusView(readLab(), admin);
  } catch {
    return null;
  }
}
export default function Campus() {
  const [view, set] = useState(load);
  const [tab, select] = useState<(typeof tabs)[number]>("Lowongan");
  const [pending, ask] = useState<{ title: string; target: string; op: CampusAction } | null>(null);
  const [query, search] = useState("");
  const [vacant, filter] = useState(false);
  const [error, fail] = useState("");
  const [notice, say] = useState("");
  if (!view)
    return (
      <main className="wrap">
        <h1>Portal kampus tidak tersedia</h1>
        <a href="/beranda">Kembali ke beranda</a>
      </main>
    );
  const { positions, orgs, reports, members, participantCount, audit } = view;
  const visible = view.staffing.filter(
    (p) =>
      (!vacant || !p.team.some((r) => r.enabled && r.active)) &&
      [p.title, orgs.find((o) => o.id === p.org)?.name, ...p.team.map((r) => r.name)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const queue = positions
    .filter((p) => p.state === "pending" || p.state === "published")
    .sort((a, b) => Number(a.state === "published") - Number(b.state === "published"));
  const open = reports.filter((r) => r.state === "open");
  function control(title: string, target: string, op: CampusAction, primary = false) {
    return (
      <button
        type="button"
        className={primary ? "primary" : ""}
        onClick={() => {
          fail("");
          say("");
          ask({ title, target, op });
        }}
      >
        {title}
      </button>
    );
  }
  return (
    <div className="partner campus">
      <header>
        <div className="wrap ptTop">
          <a className="brand" href="/beranda">
            <Mountain />
            magangkuy
          </a>
          <span className="ptLab">Simulasi kampus</span>
        </div>
      </header>
      <main className="wrap ptMain">
        <nav className="ptBetween">
          <a href="/beranda">
            <ArrowLeft />
            Beranda
          </a>
          <a href="/simulasi-internal">Tampilan mahasiswa</a>
          <a href="/mitra">Portal mitra</a>
        </nav>
        <div className="campusHero">
          <div>
            <p className="ptOver">
              <ShieldCheck size={18} /> Admin kampus
            </p>
            <h1>Moderasi kampus</h1>
            <p>Data contoh · MFA disimulasikan</p>
          </div>
          <div>
            <strong>{participantCount ?? "Disembunyikan"}</strong>
            <p>Pelamar unik · semua periode</p>
            <small>Angka tampil mulai 5 orang.</small>
          </div>
        </div>
        <div className="ptTabs">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => {
                select(t);
                say("");
              }}
            >
              {t}
              {t === "Pengaduan" && open.length > 0 ? ` (${open.length})` : ""}
            </button>
          ))}
        </div>
        {notice && (
          <p className="ptNotice" role="status">
            {notice}
          </p>
        )}
        <section className="ptBox">
          {tab === "Perekrut" && (
            <>
              <h2>Penugasan perekrut</h2>
              <p>
                Berikan akses hanya untuk posisi yang menjadi tanggung jawab perekrut. Pencabutan
                berlaku pada permintaan berikutnya.
              </p>
              <div className="staffTools">
                <input
                  type="search"
                  aria-label="Cari posisi, mitra atau perekrut"
                  placeholder="Cari posisi, mitra atau perekrut"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <button type="button" aria-pressed={vacant} onClick={() => filter(!vacant)}>
                  Belum ada perekrut
                </button>
              </div>
              {visible.map((p) => (
                <section className="staffCard" key={p.id}>
                  <small>
                    {orgs.find((o) => o.id === p.org)?.name} · {states[p.state]}
                  </small>
                  <h3>{p.title}</h3>
                  {!p.team.length && <p>Belum ada perekrut aktif di organisasi ini.</p>}
                  {p.team.map((r) => (
                    <div className="staffMember" key={r.id}>
                      <span className="staffAvatar" aria-hidden="true">
                        {r.name.slice(0, 1)}
                      </span>
                      <div>
                        <strong>{r.name}</strong>
                        <small>
                          {!r.active
                            ? "Keanggotaan nonaktif"
                            : r.enabled
                              ? "Akses kandidat aktif"
                              : "Tanpa akses"}
                        </small>
                      </div>
                      {(r.enabled || p.state === "published") &&
                        control(
                          r.enabled ? "Cabut akses" : "Tugaskan",
                          `${r.name} · ${p.title}`,
                          {
                            type: "assignment",
                            id: p.id,
                            version: p.version,
                            membershipId: r.id,
                            grant: !r.enabled,
                            reason: "",
                          },
                          !r.enabled,
                        )}
                    </div>
                  ))}
                </section>
              ))}
              {!visible.length && <p>Tidak ada posisi yang cocok.</p>}
            </>
          )}
          {tab === "Lowongan" && (
            <>
              <h2>Tinjauan lowongan</h2>
              <p>{queue.filter((p) => p.state === "pending").length} menunggu keputusan</p>
              {queue.map((p) => (
                <article className="ptRow" key={p.id}>
                  <div className="ptGrow">
                    <small>
                      {orgs.find((o) => o.id === p.org)?.name} · {states[p.state]}
                    </small>
                    <h3>{p.title}</h3>
                    <p>
                      {p.city} · {p.mode} · {p.weeks} minggu · {p.pay}
                    </p>
                    <details>
                      <summary>Detail lowongan</summary>
                      <p>{p.description}</p>
                      <p>Syarat · {p.requirements}</p>
                      <p>Tenggat · {p.deadline} WIB</p>
                    </details>
                  </div>
                  {p.state === "pending" ? (
                    <>
                      {control("Kembalikan", p.title, {
                        type: "review",
                        decision: "returned",
                        id: p.id,
                        version: p.version,
                        reason: "",
                      })}
                      {control(
                        "Terbitkan",
                        p.title,
                        {
                          type: "review",
                          decision: "published",
                          id: p.id,
                          version: p.version,
                          reason: "",
                        },
                        true,
                      )}
                    </>
                  ) : (
                    control("Tutup lowongan", p.title, {
                      type: "close",
                      id: p.id,
                      version: p.version,
                      reason: "",
                    })
                  )}
                </article>
              ))}
              {!queue.length && <p>Tidak ada lowongan aktif.</p>}
            </>
          )}
          {tab === "Pengaduan" && (
            <>
              <h2>Pengaduan terbuka</h2>
              {!open.length && <p>Tidak ada pengaduan terbuka.</p>}
              {open.map((r) => (
                <article key={r.id} className="ptRow">
                  <div className="ptGrow">
                    <small>No. {r.id}</small>
                    <h3>{positions.find((p) => p.id === r.listing)?.title ?? r.listing}</h3>
                    <strong>{r.category}</strong>
                    <p>{r.detail}</p>
                  </div>
                  {control(
                    "Selesaikan",
                    r.category,
                    { type: "resolve", id: r.id, version: r.version, reason: "" },
                    true,
                  )}
                </article>
              ))}
            </>
          )}
          {tab === "Mitra" && (
            <>
              <h2>Verifikasi mitra</h2>
              {orgs.map((o) => (
                <article className="ptRow" key={o.id}>
                  <div className="ptGrow">
                    <small>{labels[o.status]}</small>
                    <h3>{o.name}</h3>
                    <p>
                      {o.city} · {o.sector}
                    </p>
                    <p>{o.about}</p>
                  </div>
                  {control(
                    o.status === "verified" ? "Tangguhkan" : "Verifikasi",
                    o.name,
                    {
                      type: "verify",
                      status: o.status === "verified" ? "suspended" : "verified",
                      expected: o.status,
                      id: o.id,
                      reason: "",
                    },
                    o.status !== "verified",
                  )}
                </article>
              ))}
            </>
          )}
          {tab === "Anggota" && (
            <>
              <h2>Keanggotaan kampus</h2>
              {!members.length && <p>Tidak ada anggota lain.</p>}
              {members.map((m) => (
                <article className="ptRow" key={m.id}>
                  <div className="ptGrow">
                    <h3>{m.user}</h3>
                    <p>{labels[m.state]}</p>
                  </div>
                  {control(m.state === "active" ? "Tangguhkan" : "Aktifkan", m.user, {
                    type: "member",
                    id: m.id,
                    version: m.version,
                    state: m.state === "active" ? "suspended" : "active",
                    reason: "",
                  })}
                </article>
              ))}
            </>
          )}
          {tab === "Audit" && (
            <>
              <h2>Riwayat keputusan</h2>
              {!audit.length && <p>Belum ada keputusan.</p>}
              {audit
                .slice()
                .reverse()
                .map((r) => (
                  <article className="ptRow" key={r.at + r.target}>
                    <div className="ptGrow">
                      <small>
                        {new Date(r.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB ·{" "}
                        {r.actor}
                      </small>
                      <h3>
                        {labels[r.outcome]} · {r.recruiterName ?? ""}{" "}
                        {positions.find((p) => p.id === r.target)?.title ?? r.target}
                      </h3>
                      <p>{r.reason}</p>
                    </div>
                  </article>
                ))}
            </>
          )}
        </section>
      </main>
      {pending && (
        <Modal title={pending.title} close={() => ask(null)}>
          <form
            className="ptForm"
            onSubmit={(e) => {
              e.preventDefault();
              const reason = String(new FormData(e.currentTarget).get("reason"));
              try {
                const next = saveCampus((w) => moderate(w, admin, { ...pending.op, reason }));
                set(campusView(next, admin));
                ask(null);
                say(`Keputusan tersimpan untuk ${pending.target}.`);
              } catch (err) {
                fail(err instanceof Denied ? err.message : "Keputusan gagal disimpan.");
              }
            }}
          >
            <div className="panelbody">
              <strong>{pending.target}</strong>
              {pending.op.type === "assignment" && (
                <p>
                  {pending.op.grant
                    ? "Perekrut dapat melihat profil bersama dan memperbarui tahap kandidat untuk posisi ini. Catatan pribadi tetap tersembunyi."
                    : "Perekrut tidak lagi dapat melihat kandidat atau memperbarui tahap untuk posisi ini."}
                </p>
              )}
              {pending.op.type === "verify" && pending.op.status === "suspended" && (
                <p>
                  Semua lowongan yang telah diajukan atau terbit akan ditutup. Verifikasi ulang
                  tidak membukanya kembali.
                </p>
              )}
              <label>
                Alasan keputusan
                <textarea name="reason" maxLength={600} required />
              </label>
              <small>
                Jangan cantumkan identitas pelapor. Alasan untuk lowongan dapat dibaca mitra.
              </small>
              {error && <p role="alert">{error}</p>}
            </div>
            <div className="actions">
              <button type="button" onClick={() => ask(null)}>
                Batal
              </button>
              <button type="submit" className="primary">
                Simpan keputusan
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
