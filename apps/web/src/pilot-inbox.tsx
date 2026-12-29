import { useState } from "react";
import { identity } from "./cloud-store";
import "./pilot-inbox.css";

const address = (
  <span className="pilotAddress">
    naya.putri@
    <wbr />
    mhs.magangkuy.xyz
  </span>
);
const replies = [
  "Terima kasih atas undangannya. Saya bisa hadir pada jadwal tersebut.",
  "Terima kasih. Apakah wawancara bisa dijadwalkan ulang?",
];
export default function Inbox() {
  const [webmail, setWebmail] = useState(false);
  const [forward, setForward] = useState(false);
  const [message, setMessage] = useState(false);
  const [reply, setReply] = useState("");
  const [draft, setDraft] = useState(replies[0]);
  const [copied, setCopied] = useState(false);
  return (
    <main className="pilotMail">
      <a href="/jelajah">← Kembali ke Magangkuy</a>
      <h1>Email lamaran</h1>
      <p>
        Simulasi di perangkat ini. Alamat dan pesan di bawah fiktif. Tidak ada email yang dikirim.
        Muat ulang untuk menghapus simulasi.
      </p>
      <div className="pilotSwitch">
        <button type="button" aria-pressed={!webmail} onClick={() => setWebmail(false)}>
          Di aplikasi
        </button>
        <button type="button" aria-pressed={webmail} onClick={() => setWebmail(true)}>
          Webmail contoh
        </button>
      </div>
      <section>
        <h2>{webmail ? "Webmail contoh" : "Kotak masuk"}</h2>
        <strong>{address}</strong>
        {webmail && (
          <p>Pratinjau kotak masuk yang sama di webmail. Login email mandiri belum terhubung.</p>
        )}
        <label>
          <input type="checkbox" checked={forward} onChange={(e) => setForward(e.target.checked)} />{" "}
          Simulasikan penerusan ke Gmail pribadi
        </label>
        {!message ? (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setMessage(true);
              setCopied(forward);
            }}
          >
            Terima contoh undangan
          </button>
        ) : (
          <article>
            <small>Tim Rekrutmen · studio.example</small>
            <h3>Undangan wawancara magang desain</h3>
            <p>
              Halo Naya, kami ingin berdiskusi tentang portofoliomu. Apakah kamu bisa hadir hari
              Kamis pukul 10.00 WIB?
            </p>
            {copied && <p role="status">Simulasi salinan juga masuk ke Gmail.</p>}
            {reply ? (
              <div role="status">
                <strong>Balasan contoh dari {address}</strong>
                <p>{reply}</p>
              </div>
            ) : (
              <>
                <label htmlFor="pilotReply">Pilih balasan contoh</label>
                <select id="pilotReply" value={draft} onChange={(e) => setDraft(e.target.value)}>
                  {replies.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <p>{draft}</p>
                <button type="button" className="primary" onClick={() => setReply(draft ?? "")}>
                  Simulasikan balasan
                </button>
              </>
            )}
          </article>
        )}
      </section>
      {!identity() && <a href="/masuk-clerk">Coba masuk dengan Clerk dan Google →</a>}
    </main>
  );
}
