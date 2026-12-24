import { type Kind, kinds } from "@mk/contracts/documents";
import { useRef, useState } from "react";
import { PersonalClientError, type readWorkspace, uploadPrivatePdf } from "./personal-client";

type Props = {
  userId: string;
  documents: NonNullable<Awaited<ReturnType<typeof readWorkspace>>["documents"]>["items"];
  signal: AbortSignal;
  invalidate: () => void;
};
const labels = { ready: "Siap", blocked: "Diblokir", quarantine: "Karantina", purged: "Dihapus" };
export default function PrivateDocuments({ userId, documents, signal, invalidate }: Props) {
  const [rows, setRows] = useState(documents);
  const [kind, setKind] = useState<Kind>("cv");
  const [uncertain, setUncertain] = useState(false);
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const pending = useRef(false);
  const key = useRef(crypto.randomUUID());
  const latest = rows
    .filter((row) => row.kind === kind && row.state !== "purged")
    .sort((a, b) => b.revision - a.revision)[0];
  async function upload(form: HTMLFormElement) {
    const file = new FormData(form).get("file");
    if (uncertain || pending.current || signal.aborted || !(file instanceof File)) return;
    pending.current = true;
    wait(true);
    say("Mengunggah dan memeriksa PDF…");
    try {
      const checked = await uploadPrivatePdf(
        userId,
        kind,
        latest?.documentId ?? null,
        file,
        key.current,
        signal,
      );
      if (signal.aborted) return;
      setRows([checked, ...rows]);
      form.reset();
      key.current = crypto.randomUUID();
      say(
        checked.state === "ready"
          ? "PDF siap. Belum dibagikan kepada perusahaan."
          : "PDF diblokir. Berkas tidak dapat dibagikan.",
      );
    } catch (e) {
      if (signal.aborted) return;
      const reason = e instanceof PersonalClientError ? e.kind : "service";
      if (reason === "session" || reason === "access") return invalidate();
      setUncertain(reason !== "invalid");
      say(
        reason === "invalid"
          ? "PDF tidak valid atau respons tidak sesuai. Periksa format dan batas 5 MiB."
          : "Status unggahan belum pasti. Perbarui ringkasan sebelum mencoba lagi.",
      );
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return (
    <>
      <ul className="workspaceApplications">
        {rows.map((row) => (
          <li key={row.id}>
            {kinds[row.kind]} v{row.revision} · {labels[row.state]}
          </li>
        ))}
      </ul>
      <form
        onChange={() => {
          key.current = crypto.randomUUID();
          say("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void upload(e.currentTarget);
        }}
      >
        <label>
          Jenis dokumen
          <select
            disabled={busy || uncertain}
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
          >
            {Object.entries(kinds).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          PDF sintetis, maksimal 5 MiB
          <input
            name="file"
            type="file"
            accept="application/pdf"
            required
            disabled={busy || uncertain}
          />
        </label>
        <button type="submit" disabled={busy || uncertain}>
          {latest ? "Unggah versi baru" : "Unggah dokumen privat"}
        </button>
      </form>
      <p role="status">{message}</p>
    </>
  );
}
