import type { Job } from "@mk/contracts/catalog";
import { useState } from "react";
import "./relay-fit.css";

const filler = new Set(
  "i want a an for the with internship internships looking paid in and saya mau ingin cari mencari magang posisi di yang untuk dengan berbayar dan".split(
    " ",
  ),
);
export function matchesRole(job: Job, query: string, translation: string) {
  const text = [
    job.title,
    job.company,
    job.city,
    job.field,
    job.mode,
    job.requirement,
    translation,
    ...job.skills,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/[\s,!?]+/)
    .filter((word) => word && !filler.has(word))
    .every((word) =>
      ["go", "sql"].includes(word)
        ? job.skills.some((skill) => skill.toLowerCase() === word)
        : text.includes(word),
    );
}
export function Fit({ job, minimum, en }: { job: Job | undefined; minimum: number; en: boolean }) {
  const [items, setItems] = useState<string[]>([]);
  const toggle = (key: string) =>
    setItems((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
  if (!job) return null;
  const checks = en
    ? ["I have a work sample", "I checked my dates", "I confirmed who will supervise me"]
    : ["Contoh karya siap", "Jadwal sudah dicek", "Saya sudah memastikan siapa pembimbingnya"];
  const skillKey = (skill: string) => `${job.id}:skill:${skill}`;
  const missing = job.skills.filter((s) => !items.includes(skillKey(s)));
  const count = job.skills.length - missing.length;
  const question = en
    ? `Hello ${job.company}, I am interested in the ${job.title} internship. Could the placement run for at least ${minimum} weeks? Who would supervise my work, and how often would we meet?`
    : `Halo tim ${job.company}, saya tertarik dengan posisi ${job.title}. Apakah durasi magang bisa mencapai minimal ${minimum} minggu? Siapa pembimbing saya dan seberapa sering kami akan bertemu?`;
  return (
    <section className="relayCard fitPanel">
      <h2>{en ? "Prepare for this role" : "Persiapan posisi ini"}</h2>
      <p>
        {en
          ? "Select the skills you can demonstrate. Your selections stay on this page and are not sent to the assistant."
          : "Tandai keahlian yang bisa kamu tunjukkan. Pilihan hanya ada di halaman ini dan tidak dikirim ke asisten."}
      </p>
      <fieldset>
        <legend aria-live="polite">
          {en
            ? `${count} of ${job.skills.length} skills selected`
            : `${count} dari ${job.skills.length} keahlian dipilih`}
        </legend>
        <div className="fitSkills">
          {job.skills.map((s) => (
            <label key={s}>
              <input
                type="checkbox"
                checked={items.includes(skillKey(s))}
                onChange={() => toggle(skillKey(s))}
              />
              {s}
            </label>
          ))}
        </div>
      </fieldset>
      <p>
        {missing.length
          ? en
            ? `Next: prepare an example of ${missing[0]} or ask whether training is available.`
            : `Selanjutnya: siapkan contoh penggunaan ${missing[0]} atau tanyakan apakah tersedia pelatihan.`
          : en
            ? "Explain one project that used these skills."
            : "Ceritakan satu proyek yang menggunakan keahlian ini."}
      </p>
      <fieldset>
        <legend>{en ? "Before applying" : "Sebelum melamar"}</legend>
        {checks.map((label, i) => {
          const key = `${job.id}:${i}`;
          return (
            <label key={key}>
              <input type="checkbox" checked={items.includes(key)} onChange={() => toggle(key)} />
              {label}
            </label>
          );
        })}
      </fieldset>
      <label className="fitDraft">
        {en ? "Question for the recruiter" : "Pertanyaan untuk perekrut"}
        <textarea
          readOnly
          rows={5}
          value={question}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <small>
        {en ? "Local draft. Nothing has been sent." : "Draf lokal. Tidak ada pesan terkirim."}
      </small>
    </section>
  );
}
