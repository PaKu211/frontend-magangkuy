import type { Job } from "@mk/contracts/catalog";
import { kinds } from "@mk/contracts/documents";
import { options, policy } from "@mk/contracts/partner";
import { type Stage, stages } from "@mk/contracts/tracker";
import { useState } from "react";
import type { readWorkspace } from "./personal-client";
import { closed, useListingClosed } from "./use-listing-closed";

type Data = Awaited<ReturnType<typeof readWorkspace>>;
export function InternalApplication({
  data,
  job,
  submit,
  busy,
}: {
  data: Data;
  job: Job;
  busy: boolean;
  submit: (ids: string[]) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [selection, select] = useState<Record<string, string>>({});
  const ready = data.documents?.items.filter((v) => v.state === "ready") ?? [];
  const chosen = ready.filter((v) => selection[v.kind] === v.id);
  const expired = useListingClosed(job.live);
  if (job.live?.channel !== "internal") return null;
  if (expired) return <p>Pendaftaran sudah ditutup.</p>;
  return (
    <section aria-label="Pengajuan internal">
      <h3>Ajukan ke {job.company}</h3>
      <p>
        {job.title} · Uji internal dengan data sintetis. Kebijakan uji {policy}.
      </p>
      {!ready.some((v) => v.kind === "cv") ? (
        <p>Unggah CV dan tunggu hasil pemeriksaan siap. Kemudian perbarui ringkasan.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!closed(job.live) && consent && chosen.some((v) => v.kind === "cv"))
              submit(chosen.map((v) => v.id));
          }}
        >
          <p>
            Perekrut yang ditugaskan dapat melihat nama tampilan ({data.profile.data.displayName}),
            program studi jika tersedia, serta versi dokumen yang Anda pilih. Catatan pribadi tidak
            dibagikan.
          </p>
          {Object.entries(kinds).map(([kind, label]) => {
            const files = ready.filter((v) => v.kind === kind);
            return (
              files.length > 0 && (
                <label key={kind}>
                  {label}
                  {kind === "cv" ? " (wajib)" : " (opsional)"}
                  <select
                    required={kind === "cv"}
                    disabled={busy}
                    value={selection[kind] ?? ""}
                    onChange={(e) => {
                      setConsent(false);
                      select({ ...selection, [kind]: e.target.value });
                    }}
                  >
                    <option value="">{kind === "cv" ? "Pilih versi" : "Tidak dibagikan"}</option>
                    {files.map((v) => (
                      <option key={v.id} value={v.id}>
                        {label} v{v.revision} · {v.size} byte
                      </option>
                    ))}
                  </select>
                </label>
              )
            );
          })}
          <p>
            Dokumen yang akan dibagikan:{" "}
            {chosen.map((v) => `${kinds[v.kind]} v${v.revision}`).join(", ") || "belum dipilih"}.
            Versi baru tidak mengganti lampiran yang sudah dikirim.
          </p>
          <label>
            <input
              type="checkbox"
              checked={consent}
              disabled={busy || !selection.cv}
              required
              onChange={(e) => setConsent(e.target.checked)}
            />{" "}
            Saya setuju data dan versi terpilih dibagikan kepada {job.company} untuk seleksi ini.
          </label>
          <button type="submit" disabled={busy || !consent || !selection.cv}>
            Kirim lamaran uji
          </button>
        </form>
      )}
    </section>
  );
}

export function InternalDecision({
  stage,
  student,
  label,
  busy,
  decide,
}: {
  stage: Stage;
  student: boolean;
  label: string;
  busy: boolean;
  decide: (next: Stage) => void;
}) {
  const choices = options(stage, student);
  const [target, select] = useState<Stage | null>(null);
  if (!choices.length) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (target && choices.some((v) => v === target)) decide(target);
      }}
    >
      <label>
        Keputusan untuk {label}
        <select
          required
          disabled={busy}
          value={target ?? ""}
          onChange={(e) => select(choices.find((v) => v === e.target.value) ?? null)}
        >
          <option value="">Pilih tindakan</option>
          {choices.map((v) => (
            <option key={v} value={v}>
              {v === "withdrawn" ? "Tarik lamaran" : stages[v]}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <div key={target}>
          {target === "withdrawn" && (
            <p>
              Penarikan menghentikan seleksi dan akses baru ke lampiran. Salinan yang sudah diunduh
              tidak dapat ditarik kembali.
            </p>
          )}
          <label>
            <input type="checkbox" required disabled={busy} /> Saya mengonfirmasi perubahan menjadi{" "}
            {stages[target]}.
          </label>
          <button type="submit" disabled={busy}>
            Konfirmasi keputusan
          </button>
        </div>
      )}
    </form>
  );
}
