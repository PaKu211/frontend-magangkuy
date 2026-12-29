import { useEffect, useState } from "react";
import { ApiError, call } from "./cloud-store";

type RouteStatus = {
  address: string;
  active: boolean;
  confirmed: boolean;
  registered: boolean;
  eligible: boolean;
  pending: boolean;
  automatic: boolean;
  checked: boolean;
};
export function StudentAlias({ id }: { id: string }) {
  const [info, setInfo] = useState<RouteStatus>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    let cancelled = false;
    void call("alias", { id, action: "status" })
      .then((r) => {
        if (!cancelled) setInfo(r);
      })
      .catch(() => {
        if (!cancelled) setNote("Status email belum tersedia.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);
  async function run(action: string, fields: object = {}) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const result = await call("alias", { id, action, ...fields });
      const updated = await call("alias", { id, action: "status" });
      setInfo(updated);
      if (result.status === "code")
        setNote("Kode dikirim. Periksa Gmail termasuk folder spam. Kode berlaku 10 menit.");
      if (action === "pause") setNote("Penerusan dihentikan. Pesan baru akan ditolak.");
    } catch (e) {
      const code = e instanceof ApiError ? e.status : 0;
      if (code === 503 && (action === "activate" || action === "confirm")) {
        const current = await call("alias", { id, action: "status" }).catch(() => null);
        if (current) setInfo(current);
        setNote("Penerusan belum aktif. Admin dapat memeriksa permintaanmu. Coba cek lagi nanti.");
        return;
      }
      setNote(
        code === 429
          ? action === "request"
            ? "Tunggu 5 menit sebelum meminta kode baru."
            : "Tunggu 30 detik sebelum mengecek lagi."
          : code === 403
            ? "Kode salah atau kedaluwarsa. Periksa verifikasi akun."
            : code === 422
              ? "Periksa alamat Gmail atau kode."
              : "Belum berhasil. Muat ulang status lalu coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="studentAlias" aria-label="Email magang">
      <h4>Email magang</h4>
      {info && (
        <>
          <strong>
            {info.address.split("@")[0]}@<wbr />
            {info.address.split("@")[1]}
          </strong>
          {info.active ? (
            <>
              <p>
                Aktif · Email diteruskan ke Gmail terverifikasi. Balasan dari Gmail dapat
                memperlihatkan alamat pribadi.
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(info.address);
                    setNote("Alamat disalin.");
                  } catch {
                    setNote("Pilih teks alamat untuk menyalinnya.");
                  }
                }}
              >
                Salin alamat
              </button>
              <button type="button" disabled={busy} onClick={() => void run("pause")}>
                Jeda penerusan
              </button>
            </>
          ) : (
            <>
              <p>Belum aktif · Jangan pakai alamat ini untuk melamar dulu.</p>
              {!info.eligible ? (
                <p>Tambahkan dan verifikasi email akun terlebih dahulu.</p>
              ) : (
                <>
                  <p>
                    Hanya untuk menerima email. Setelah dikonfirmasi, Gmail tujuan tidak dapat
                    diganti di sini.
                  </p>
                  {info.confirmed || info.registered ? (
                    <>
                      {info.checked ? (
                        <p>
                          {info.automatic
                            ? "Jika ada email verifikasi Cloudflare di Gmail, ikuti tautannya. Cek status lagi setelah 30 detik."
                            : "Menunggu admin mendaftarkan tujuan dan mengaktifkan rute. Konfirmasikan email dari Cloudflare jika diminta."}
                        </p>
                      ) : (
                        <p>
                          {info.registered
                            ? "Gunakan Gmail pendaftaranmu."
                            : "Gunakan Gmail yang telah kamu konfirmasi."}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(info.checked && !info.automatic ? "status" : "activate")
                        }
                      >
                        {info.checked ? "Cek status penerusan" : "Aktifkan penerusan"}
                      </button>
                    </>
                  ) : (
                    <>
                      {info.pending && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void run("confirm", {
                              code: new FormData(e.currentTarget).get("code"),
                            });
                          }}
                        >
                          <label>
                            Kode dari Gmail
                            <input
                              name="code"
                              required
                              pattern="[0-9]{8}"
                              maxLength={8}
                              inputMode="numeric"
                              autoComplete="one-time-code"
                            />
                          </label>
                          <button type="submit" disabled={busy}>
                            Konfirmasi Gmail
                          </button>
                        </form>
                      )}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run("request", {
                            gmail: new FormData(e.currentTarget).get("gmail"),
                          });
                        }}
                      >
                        <label>
                          Gmail pribadi
                          <input
                            type="email"
                            required
                            name="gmail"
                            placeholder="nama@gmail.com"
                            maxLength={74}
                          />
                        </label>
                        <button type="submit" disabled={busy}>
                          {info.pending ? "Kirim kode baru" : "Kirim kode Gmail"}
                        </button>
                      </form>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      <small role="status">{busy ? "Memeriksa…" : note}</small>
      {!info && note && (
        <button type="button" disabled={busy} onClick={() => void run("status")}>
          Coba lagi
        </button>
      )}
    </section>
  );
}
