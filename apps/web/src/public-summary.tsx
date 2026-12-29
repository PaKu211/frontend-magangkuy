import { useEffect, useRef, useState } from "react";

export function PublicSummary({ id }: { id: string }) {
  const [result, setResult] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "error" | "ready">("idle");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  async function load() {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setState("loading");
    try {
      const response = await fetch(`/api/v1/listings/${id}/summary`, {
        method: "POST",
        credentials: "omit",
        redirect: "error",
        headers: { "X-Magangkuy-Action": "summary" },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(27000)]),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (typeof data?.summary !== "string" || !data.summary.trim() || data.summary.length > 2000)
        throw Error();
      setResult(data.summary);
      setState("ready");
    } catch {
      if (!controller.signal.aborted) setState("error");
    } finally {
      current.current = null;
    }
  }
  return (
    <section className="liveSource" aria-label="Ringkasan AI">
      <strong>Ringkasan AI · Keenable</strong>
      <p>
        {state === "ready"
          ? "Ringkasan bisa keliru. Cocokkan dengan sumber resmi di bawah."
          : "Ringkas tugas dan syarat dari halaman perekrut. Hanya tautan lowongan yang dikirim ke Keenable."}
      </p>
      <div role="status" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {state === "loading"
          ? "Membaca sumber resmi…"
          : state === "error"
            ? "Ringkasan belum tersedia. Buka sumber resmi di bawah."
            : result}
      </div>
      {state !== "ready" && (
        <button className="primary" type="button" disabled={state === "loading"} onClick={load}>
          {state === "error" ? "Coba lagi" : "Ringkas lowongan"}
        </button>
      )}
    </section>
  );
}
