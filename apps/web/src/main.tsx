import "@fontsource-variable/plus-jakarta-sans";
import "@mk/ui/tokens.css";
import {
  ArrowUpRight,
  Bookmark,
  Boxes,
  Clock3,
  Compass,
  Layers,
  MapPin,
  Mountain,
  Orbit,
  Search,
} from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const jobs = [
  {
    id: 1,
    title: "Frontend Developer",
    company: "Orbit Digital",
    location: "Jakarta",
    mode: "Hybrid",
    duration: 6,
    icon: Orbit,
  },
  {
    id: 2,
    title: "Product Designer",
    company: "Studio Lapis",
    location: "Bandung",
    mode: "Remote",
    duration: 3,
    icon: Layers,
  },
  {
    id: 3,
    title: "Data Analyst",
    company: "Ruang Data",
    location: "Tangerang",
    mode: "Onsite",
    duration: 6,
    icon: Boxes,
  },
];
function App() {
  const [saved, setSaved] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState(false);
  const shown = jobs.filter(
    (j) =>
      (!collection || saved.includes(j.id)) &&
      [j.title, j.company, j.location, j.mode]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function navigate(to: boolean) {
    setCollection(to);
    setQuery("");
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <Mountain />
            magangkuy
          </strong>
          <nav aria-label="Navigasi utama">
            <button type="button" aria-pressed={!collection} onClick={() => navigate(false)}>
              <Compass />
              Jelajah
            </button>
            <button type="button" aria-pressed={collection} onClick={() => navigate(true)}>
              <Bookmark />
              Tersimpan ({saved.length})
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <svg
            className="hills"
            viewBox="0 0 600 260"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <circle cx="435" cy="91" r="51" fill="#e5f9b2" />
            <path d="M40 260 302 75 386 144 498 47 600 124V260Z" fill="#87c3ae" />
            <path
              d="m259 106 43-31 36 30-19-5-14 8-14-11zM443 95l55-48 66 50-41-10-18 10-14-17z"
              fill="#e5f4ef"
            />
            <path d="M0 260Q204 112 372 175T600 120V260Z" fill="#38937c" />
            <path d="M85 260Q317 239 427 170T600 162V260Z" fill="#08685c" />
            <path d="M407 260Q518 221 462 207T505 165Q430 198 488 205T476 260Z" fill="#e5f9b2" />
          </svg>
          <div className="copy">
            <h1>{collection ? "Lowongan tersimpan" : "Cari tempat magangmu"}</h1>
            <p>
              {collection
                ? "Tinjau pilihanmu selama sesi ini."
                : "Telusuri posisi, perusahaan, atau kota yang kamu minati."}
            </p>
            <label>
              <Search />
              <input
                type="search"
                aria-label="Cari lowongan"
                placeholder="Posisi, perusahaan, atau kota"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
        </section>
        <div className="heading">
          <h2 aria-live="polite">{shown.length} lowongan</h2>
          <span>Pratinjau · Data contoh</span>
        </div>
        <div className="grid">
          {shown.map((j) => {
            const active = saved.includes(j.id);
            return (
              <article key={j.id}>
                <div className="top">
                  <div className="logo">
                    <j.icon />
                  </div>
                  <button
                    type="button"
                    aria-label={`Simpan ${j.title}`}
                    aria-pressed={active}
                    onClick={() =>
                      setSaved(active ? saved.filter((id) => id !== j.id) : [...saved, j.id])
                    }
                  >
                    <Bookmark fill={active ? "currentColor" : "none"} />
                  </button>
                </div>
                <h3>{j.title}</h3>
                <p>{j.company}</p>
                <div className="meta">
                  <span>
                    <MapPin />
                    {j.location}
                  </span>
                  <span>
                    <Clock3 />
                    {j.duration} bulan
                  </span>
                  <b>{j.mode}</b>
                </div>
              </article>
            );
          })}
        </div>
        {!shown.length && (
          <section className="empty">
            <p>{query ? "Tidak ada yang cocok." : "Belum ada lowongan tersimpan."}</p>
            <button type="button" onClick={() => (query ? setQuery("") : navigate(false))}>
              {query ? "Hapus pencarian" : "Jelajahi lowongan"}
              <ArrowUpRight />
            </button>
          </section>
        )}
        <footer>Bookmark hanya tersimpan sampai halaman dimuat ulang.</footer>
      </main>
    </>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
