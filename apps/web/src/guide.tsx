import { ArrowRight, Bookmark, FileCheck2, Search, ShieldCheck } from "lucide-react";
import "./guide.css";

const steps = [
  {
    number: "01",
    icon: Search,
    title: "Temukan peluang yang sesuai",
    text: "Cari posisi atau keahlian, lalu periksa lokasi, sistem kerja, fasilitas dan tenggat. Bandingkan pilihan sebelum memutuskan.",
    href: "/jelajah",
    action: "Jelajahi lowongan",
  },
  {
    number: "02",
    icon: Bookmark,
    title: "Susun pilihan dan persiapan",
    text: "Simpan lowongan yang menarik dan catat langkah berikutnya. Bookmark menandai minat; bukan bukti pengiriman lamaran.",
    href: "/tersimpan",
    action: "Lihat pilihan tersimpan",
  },
  {
    number: "03",
    icon: FileCheck2,
    title: "Periksa berkas dan kanal daftar",
    text: "Baca persyaratan dan sumber lowongan. Untuk pengajuan internal, tinjau penerima, versi dokumen dan persetujuan sebelum mengirim.",
    href: "/ruang-kerja",
    action: "Periksa kesiapan akun",
  },
  {
    number: "04",
    icon: ShieldCheck,
    title: "Pantau proses dengan jelas",
    text: "Bedakan catatan pribadi dengan status resmi mitra. Simpan tanda terima pengajuan dan ikuti instruksi seleksi dari sumber yang sah.",
    href: "/lamaran",
    action: "Buka catatan persiapan",
  },
];
const questions = [
  [
    "Apakah menekan Simpan berarti sudah melamar?",
    "Belum. Simpan hanya menambahkan lowongan ke pilihanmu. Catatan Persiapan juga tidak mengirim berkas ke perusahaan. Pengajuan resmi harus melalui kanal pendaftaran yang disebutkan dan menghasilkan bukti pengiriman.",
  ],
  [
    "Apakah data saya sudah tersimpan di akun?",
    "Ruang contoh menyimpan progres selama tab browser terbuka. Data tersebut belum tersinkronisasi antarperangkat. Buka Ruang kerja untuk melihat apakah sesi dan layanan akun tersedia. Data contoh tidak dipindahkan otomatis ke akun.",
  ],
  [
    "Bolehkah saya mengunggah CV asli?",
    "Gunakan hanya PDF sintetis selama evaluasi demo. Unggahan privat baru dapat digunakan setelah layanan akun, penyimpanan dan pemindai diaktifkan serta diverifikasi. Dokumen yang belum lolos pemindaian tidak boleh dibagikan.",
  ],
  [
    "Bagaimana jika lowongan berasal dari luar kampus?",
    "Periksa sumber dan kanal pendaftaran eksternal. Kamu dapat mencatat peluang secara manual tanpa AI. Menambahkan catatan atau membuka tautan tidak mengirim lamaran. Pastikan tenggat dan persyaratan pada sumber asli.",
  ],
  [
    "Siapa yang dapat membaca catatan pribadi?",
    "Catatan pribadi diperuntukkan bagi pemilik akun. Perekrut hanya boleh mengakses kandidat posisi yang ditugaskan beserta data yang dibagikan untuk pengajuan itu. Status sebagai mitra tidak memberi akses ke semua mahasiswa.",
  ],
  [
    "Apakah magang otomatis diakui sebagai kredit akademik?",
    "Tidak. Persetujuan akademik, pembimbing, konversi kredit dan penilaian mengikuti kebijakan resmi kampus. Konfirmasikan kepada pengelola program studi; status diterima perusahaan bukan pengesahan akademik.",
  ],
];

export default function Guide() {
  return (
    <main className="wrap studentGuide" id="main-content">
      <section className="guideHero" aria-labelledby="guide-title">
        <div>
          <p className="guideEyebrow">PANDUAN MAHASISWA · ITTS</p>
          <h1 id="guide-title">
            Langkah kecil hari ini.
            <br />
            <span>Awal karier yang lebih terarah.</span>
          </h1>
          <p>
            Mulai dari mencari peluang sampai memantau seleksi. Kenali setiap langkah, siapkan
            pilihanmu, dan selalu tahu apa yang benar-benar terkirim.
          </p>
          <a className="guidePrimary" href="/jelajah">
            Temukan tempat magang <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <aside className="guideChecklist" aria-label="Sebelum mulai">
          <span className="guidePill">SEBELUM MULAI</span>
          <h2>Persiapan yang membuatmu selangkah lebih siap</h2>
          <ul>
            <li>Kenali bidang dan keahlian yang ingin dikembangkan.</li>
            <li>Cocokkan jadwal magang dengan kegiatan kuliah.</li>
            <li>Periksa sumber, fasilitas dan tenggat lowongan.</li>
            <li>Konfirmasikan persyaratan akademik ke kampus.</li>
          </ul>
        </aside>
      </section>
      <section className="guideSteps" aria-labelledby="steps-title">
        <p className="guideEyebrow">DARI PELUANG KE PENGALAMAN</p>
        <h2 id="steps-title">Empat langkah perjalanan magangmu</h2>
        <ol>
          {steps.map(({ number, icon: Icon, title, text, href, action }) => (
            <li key={number}>
              <div className="guideStepTop">
                <Icon aria-hidden="true" />
                <span>{number}</span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
              <a href={href}>
                {action} <ArrowRight size={16} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      </section>
      <section className="guideNotice" aria-labelledby="guide-demo">
        <ShieldCheck aria-hidden="true" />
        <div>
          <h2 id="guide-demo">Kenali ruang contoh dan ruang akun</h2>
          <p>
            Katalog evaluasi menggunakan data sintetis. Ruang contoh membantu mencoba alur per tab,
            sedangkan Ruang kerja menampilkan ketersediaan layanan akun. Selama evaluasi, gunakan
            identitas dan berkas fiktif.
          </p>
        </div>
        <a href="/ruang-kerja">
          Lihat status akun <ArrowRight size={16} aria-hidden="true" />
        </a>
      </section>
      <section className="guideFaq" aria-labelledby="faq-title">
        <div>
          <p className="guideEyebrow">BANTUAN</p>
          <h2 id="faq-title">Yang sering ditanyakan</h2>
          <p>Jawaban singkat agar kamu bisa melangkah dengan yakin.</p>
        </div>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="guideFooter">
        <p>Magangkuy · Ruang persiapan perjalanan magang mahasiswa ITTS.</p>
        <p>
          <a href="https://www.itts.ac.id/" target="_blank" rel="noopener noreferrer">
            Institut Teknologi Tangerang Selatan (tab baru)
          </a>
        </p>
        <a href="https://maganghub.kemnaker.go.id/" target="_blank" rel="noopener noreferrer">
          Kunjungi MagangHub Kemnaker (tab baru) <ArrowRight size={16} aria-hidden="true" />
        </a>
        <p>
          Referensi layanan pemagangan nasional. Magangkuy merupakan proyek terpisah dan tidak
          menyatakan afiliasi dengan Kemnaker.
        </p>
      </footer>
    </main>
  );
}
