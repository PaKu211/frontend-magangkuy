import { useReverification } from "@clerk/react";
import { type PrivacyInput, privacyReceipt } from "@mk/contracts/privacy";
import { useEffect, useRef, useState } from "react";
import { ownerToken, PersonalClientError } from "./personal-client";

type Receipt = ReturnType<typeof privacyReceipt.parse>;
type Props = { userId: string; signal: AbortSignal; invalidate: () => void };
type Operation = { userId: string; signal: AbortSignal } & (
  | { input: PrivacyInput; key: string }
  | { download: Receipt }
  | { list: true }
);
const states = {
  pending: "Menunggu peninjauan",
  processing: "Sedang diproses",
  completed: "Selesai",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
};

type Outcome =
  | { items: Receipt[] }
  | { receipt: Receipt }
  | { file: Blob; format: "csv" | "json" }
  | {
      clerk_error: {
        type: "forbidden";
        reason: "reverification-error";
        metadata: { reverification: { level: "first_factor"; afterMinutes: number } };
      };
    };
async function send(op: Operation): Promise<Outcome> {
  const token = await ownerToken(op.userId, op.signal, !("list" in op));
  const path = "download" in op ? `/${op.download.id}/download` : "";
  const response = await fetch(`/api/v1/me/privacy-requests${path}`, {
    method: "list" in op ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      ...("input" in op ? { "Content-Type": "application/json", "Idempotency-Key": op.key } : {}),
    },
    ...("input" in op ? { body: JSON.stringify(op.input) } : {}),
    signal: AbortSignal.any([op.signal, AbortSignal.timeout(15000)]),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  op.signal.throwIfAborted();
  if (response.status === 403) {
    const error = await response.json();
    if (error?.error?.code === "REVERIFICATION_REQUIRED")
      return {
        clerk_error: {
          type: "forbidden",
          reason: "reverification-error",
          metadata: { reverification: { level: "first_factor", afterMinutes: 5 } },
        },
      } as const;
    throw new PersonalClientError("access");
  }
  if (response.status === 401) throw new PersonalClientError("session");
  if (!response.ok) throw new PersonalClientError("service");
  if ("download" in op) {
    const format = op.download.format;
    const mime = format === "csv" ? "text/csv" : "application/json";
    if (!format || response.headers.get("content-type")?.split(";")[0] !== mime)
      throw new PersonalClientError("invalid");
    return { file: await response.blob(), format };
  }
  const body = await response.json();
  if ("list" in op) return { items: privacyReceipt.array().parse(body.items) };
  const receipt = privacyReceipt.parse(body.data);
  if (
    receipt.kind !== op.input.kind ||
    (op.input.kind === "export" && receipt.format !== op.input.format)
  )
    throw new PersonalClientError("invalid");
  return { receipt };
}

export default function PrivacyActions({ userId, signal, invalidate }: Props) {
  const verified = useReverification(send);
  const [receipts, show] = useState<Receipt[]>([]);
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const [confirm, ask] = useState(false);
  const pending = useRef(false);
  const retries = useRef(new Map<string, string>());
  const [available, ready] = useState(false);
  useEffect(() => {
    let active = true;
    void send({ userId, signal, list: true })
      .then((result) => {
        if (!active || signal.aborted || !("items" in result)) return;
        show(result.items);
        ready(true);
      })
      .catch((error) => {
        if (!active || signal.aborted) return;
        if (error instanceof PersonalClientError && ["access", "session"].includes(error.kind))
          return invalidate();
        say("Layanan privasi belum tersedia. Perbarui ringkasan untuk mencoba lagi.");
      });
    return () => {
      active = false;
    };
  }, [userId, signal, invalidate]);
  async function run(action: PrivacyInput | Receipt) {
    if (signal.aborted || pending.current || !available) return;
    pending.current = true;
    wait(true);
    say("Memeriksa sesi…");
    const name = action.kind === "erase" ? "erase" : (action.format ?? "");
    const key = retries.current.get(name) ?? crypto.randomUUID();
    try {
      if (!("id" in action)) retries.current.set(name, key);
      const result = await verified(
        "id" in action
          ? { userId, signal, download: action }
          : { userId, signal, input: action, key },
      );
      if (signal.aborted) return;
      if (result && "receipt" in result) {
        const receipt = result.receipt;
        retries.current.delete(name);
        show((rows) => [receipt, ...rows.filter((r) => r.id !== receipt.id)].slice(0, 20));
        ask(false);
        say(
          receipt.kind === "erase"
            ? "Permintaan diterima. Akun belum dihapus."
            : "Ekspor tersedia selama 10 menit. Pilih Unduh untuk menyimpan salinan.",
        );
      } else if (result && "file" in result) {
        const link = document.createElement("a");
        const url = URL.createObjectURL(result.file);
        link.href = url;
        link.download = `magangkuy.${result.format}`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        say("Unduhan dimulai. Simpan berkas di tempat pribadi.");
      } else say("Verifikasi belum selesai. Coba lagi.");
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof PersonalClientError && ["access", "session"].includes(error.kind))
        return invalidate();
      say("Tindakan belum terkonfirmasi. Periksa sesi dan masa berlaku ekspor, lalu coba lagi.");
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  const open = receipts.some(
    (r) => r.kind === "erase" && ["pending", "processing"].includes(r.state),
  );
  return (
    <div className="privacyControls">
      <p>
        CSV berisi lamaran tanpa catatan. JSON juga memuat profil, catatan privat, simpanan,
        riwayat, pengingat dan metadata dokumen, bukan isi PDF.
      </p>
      <div className="privacyActions">
        <button
          type="button"
          disabled={!available || busy}
          onClick={() => void run({ kind: "export", format: "csv" })}
        >
          Ekspor CSV
        </button>
        <button
          type="button"
          disabled={!available || busy}
          onClick={() => void run({ kind: "export", format: "json" })}
        >
          Ekspor JSON
        </button>
        <button
          type="button"
          aria-expanded={confirm}
          disabled={!available || open || busy}
          onClick={() => ask(!confirm)}
        >
          Ajukan penghapusan akun
        </button>
      </div>
      {confirm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run({ kind: "erase", confirm: true });
          }}
        >
          <p>
            Jika disetujui, akses akun dan data pribadi dapat hilang. Salinan yang sudah dibagikan
            ke mitra tidak otomatis ditarik. Tim harus meninjau kewajiban retensi terlebih dahulu.
          </p>
          <label>
            <input type="checkbox" required disabled={busy} /> Saya memahami dampaknya dan meminta
            peninjauan penghapusan.
          </label>
          <div className="privacyActions">
            <button disabled={busy} type="submit">
              Kirim permintaan penghapusan
            </button>
            <button type="button" disabled={busy} onClick={() => ask(false)}>
              Batal
            </button>
          </div>
        </form>
      )}
      <p role="status">{message}</p>
      {receipts.length > 0 && (
        <>
          <h3>Tanda terima terbaru</h3>
          <ul>
            {receipts.map((r) => (
              <li key={r.id}>
                {r.kind === "erase" ? "Penghapusan" : `Ekspor ${r.format?.toUpperCase() ?? ""}`} ·{" "}
                {states[r.state]} ·{" "}
                {new Date(r.requestedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB
                <br />
                <code>{r.id}</code>
                {r.kind === "export" &&
                  r.state === "completed" &&
                  r.format &&
                  r.expiresAt &&
                  Date.parse(r.expiresAt) > Date.now() && (
                    <div className="privacyActions">
                      <button type="button" disabled={busy} onClick={() => void run(r)}>
                        Unduh {r.format.toUpperCase()}
                      </button>
                    </div>
                  )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
