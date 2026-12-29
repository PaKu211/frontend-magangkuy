import { useEffect, useRef, useState } from "react";

const features = {
  summary: [
    "Ringkasan",
    "Ringkas tugas dan syarat dari halaman resmi perekrut.",
    "Ringkas lowongan",
  ],
  skills: [
    "Kecocokan",
    "Bandingkan keterampilanmu dengan syarat tertulis. Pencocokan kata dilakukan di perangkat ini.",
    "Ambil keterampilan",
  ],
  company: ["Perusahaan", "Baca profil singkat dari sumber resmi perekrut.", "Lihat profil"],
  application: [
    "Lamaran",
    "Siapkan daftar periksa dan contoh poin CV. Gunakan pengalamanmu sendiri.",
    "Siapkan lamaran",
  ],
  interview: [
    "Wawancara",
    "Berlatih dengan pertanyaan berdasarkan deskripsi posisi.",
    "Buat latihan",
  ],
  check: [
    "Cek sumber",
    "Periksa tenggat, cara mendaftar dan indikasi biaya. Hasil ini tidak menjamin keamanan.",
    "Periksa lowongan",
  ],
  discover: [
    "Posisi serupa",
    "Temukan peluang dari papan karier lain di bidang ini. Cek kembali lokasi dan statusnya.",
    "Cari posisi serupa",
  ],
} as const;
type Feature = keyof typeof features;
type Result = { summary?: string; source?: string; links?: Array<{ title: string; url: string }> };
function Match({ text }: { text: string }) {
  const [skills, setSkills] = useState("");
  const list = [
    ...new Set(
      text
        .split(/[\n,;]+/)
        .map((s) => s.replace(/^[-*•\s]+/, "").trim())
        .filter(Boolean),
    ),
  ].slice(0, 10);
  const personal = skills
    .toLowerCase()
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  return (
    <div className="matchBox">
      <label>
        Keterampilanmu, pisahkan dengan koma
        <input
          placeholder="Excel, SQL, bahasa Inggris"
          value={skills}
          maxLength={350}
          onChange={(e) => setSkills(e.target.value)}
        />
      </label>
      <ul>
        {list.map((item) => (
          <li key={item}>
            {item}
            {personal.length > 0 && (
              <strong>
                {personal.some(
                  (s) =>
                    item
                      .toLowerCase()
                      .split(/[^\p{L}\p{N}+#.]+/u)
                      .includes(s) || item.toLowerCase() === s,
                )
                  ? " · Cocok"
                  : " · Cek lagi"}
              </strong>
            )}
          </li>
        ))}
      </ul>
      <small>Pencocokan ini tidak menentukan kelulusan seleksi.</small>
    </div>
  );
}
export function PublicSummary({ id }: { id: string }) {
  const [feature, setFeature] = useState<Feature>("summary");
  const [results, setResults] = useState<Partial<Record<Feature, Result>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const result = results[feature];
  async function load() {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/listings/${id}/${feature}`, {
        method: "POST",
        credentials: "omit",
        redirect: "error",
        headers: { "X-Magangkuy-Action": "summary" },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(27000)]),
      });
      if (response.status === 429) {
        const daily = (await response.json().catch(() => null))?.error?.code === "AI_DAILY_LIMIT";
        setError(
          daily
            ? "Kuota AI hari ini habis. Kuota diperbarui pukul 07.00 WIB. Kamu tetap bisa membuka sumber asli."
            : "Batas sementara tercapai. Coba lagi satu menit lagi.",
        );
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (
        feature === "discover"
          ? !Array.isArray(data?.links)
          : typeof data?.summary !== "string" || !data.summary.trim() || data.summary.length > 2000
      )
        throw Error();
      setResults((old) => ({ ...old, [feature]: data }));
    } catch {
      if (!controller.signal.aborted)
        setError("Sumber belum bisa dibaca. Kamu tetap dapat membuka halaman perekrut.");
    } finally {
      current.current = null;
      setPending(false);
    }
  }
  return (
    <section className="liveSource careerAI" aria-label="Asisten magang">
      <div className="aiHeading">
        <strong>Asisten magang</strong>
        <a href="https://keenable.ai/" target="_blank" rel="noreferrer">
          Sponsor · Keenable
        </a>
      </div>
      <div className="aiChoices">
        {(Object.keys(features) as Feature[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={feature === key}
            disabled={pending}
            onClick={() => {
              setFeature(key);
              setError("");
            }}
          >
            {features[key][0]}
          </button>
        ))}
      </div>
      <p>{features[feature][1]}</p>
      <div role="status">{pending ? "Membaca sumber…" : error}</div>
      {result ? (
        <>
          {feature === "skills" ? (
            <Match text={result.summary ?? ""} />
          ) : (
            <div className="aiAnswer">{result.summary}</div>
          )}
          {result.source && (
            <a href={result.source} target="_blank" rel="noreferrer">
              Sumber profil perusahaan ↗
            </a>
          )}
          {result.links?.map((item) => (
            <a
              className="aiJobLink"
              href={item.url}
              key={item.url}
              rel="noreferrer"
              target="_blank"
            >
              {item.title} ↗
            </a>
          ))}
          {result.links?.length === 0 && (
            <p>Belum ada hasil tambahan dari papan karier yang didukung.</p>
          )}
          <small>Hasil AI bisa keliru. Periksa sumber resmi sebelum mendaftar.</small>
        </>
      ) : (
        <button type="button" disabled={pending} className="primary" onClick={load}>
          {error ? "Coba lagi" : features[feature][2]}
        </button>
      )}
    </section>
  );
}
