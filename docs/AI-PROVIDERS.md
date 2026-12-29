# Mengganti penyedia AI Magangkuy

## Keputusan teknis · 29 Desember 2026

Enam fitur Asisten magang memakai satu [adapter TypeScript](../apps/api/src/listing-ai.ts) di Worker. Untuk satu aplikasi dengan satu model aktif, panggilan HTTPS langsung cukup. LiteLLM Proxy menambah layanan yang perlu dioperasikan. Jika beberapa aplikasi nanti perlu berbagi kredensial virtual, tarif atau perutean model, arahkan adapter ke LiteLLM dan gunakan alias modelnya. Periksa kebijakan pengulangan dan biaya di proxy.

| AI_PROVIDER | Ringkasan, keterampilan, lamaran, wawancara, pemeriksaan dan profil | Posisi serupa |
| --- | --- | --- |
| `keenable` (bawaan) | Keenable Fetch | Keenable Search |
| `openai-compatible` | SmartRecruiters dan model pilihan | Keenable Search |
| `off` | Mati | Mati |

`KEENABLE_MODE=off` mematikan bagian Keenable saja. Kurasi operator berjalan terpisah. Browser tidak menentukan model atau mengirim prompt bebas.

## Uji lokal

1. Jalankan `pnpm test:ai` untuk menguji tanpa akun atau tagihan. Untuk uji nyata, setel batas belanja di penyedia lebih dulu.
2. Jalankan `pnpm setup:public`. Tambahkan contoh berikut ke `.dev.vars` di root yang diabaikan Git. Ganti model dan kunci secara lokal. Jangan gunakan awalan `VITE_`.

```dotenv
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=<nama-model>
AI_API_KEY=<kunci-khusus-pengujian>
AI_DAILY_LIMIT=5
KEENABLE_MODE=off
```

3. Jalankan `pnpm check:ai` untuk memeriksa variabel lokal di `wrangler.public.jsonc` dan `.dev.vars` tanpa mengirim permintaan. Lalu jalankan `pnpm dev:public`. Buka `http://localhost:8790/jelajah`, pilih lowongan lalu **Ringkas lowongan**. Cocokkan dengan halaman asli dan pemakaian di dasbor penyedia. Mengulang pada sumber yang sama dapat memakai cache. Mode `pnpm dev:snapshot` selalu mematikan AI.
4. Untuk berpindah, hentikan Worker lokal, ganti URL dasar, nama model dan kunci bersama-sama, lalu mulai ulang.

| Contoh layanan | AI_BASE_URL | AI_MODEL |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | ID model chat |
| OpenRouter | `https://openrouter.ai/api/v1` | `organisasi/model` |
| Groq | `https://api.groq.com/openai/v1` | ID model dari katalog |
| LiteLLM Proxy | `https://proxy.example.org/v1` | Alias model pada proxy |

Contoh di atas belum diuji dengan akun nyata. Worker menambahkan `/chat/completions` dan memakai Bearer, pesan system dan user, `stream=false` serta `max_tokens=400`. Model harus mengembalikan teks di `choices[0].message.content` dengan `finish_reason=stop`. Model yang hanya menerima parameter lain atau API native Gemini maupun Anthropic perlu gateway kompatibel atau adapter tambahan.

## Data dan biaya

Worker memeriksa kecocokan ID, perusahaan, negara, tipe dan status iklan publik. Untuk profil hanya nama dan deskripsi perusahaan yang dipakai. Untuk tugas lain, batas tugas, syarat dan informasi tambahan masing-masing 3.500, 2.500 dan 1.000 karakter ditambah judul dan perusahaan. Filter kontak bersifat heuristik. Tinjau kebijakan penyimpanan data penyedia karena teks publik masih mungkin memuat nama atau kontak. Data akun, CV dan catatan pelamar tidak diambil.

`AI_DAILY_LIMIT` wajib berupa bilangan bulat 1–1000. Semua model chat di D1 yang sama berbagi jatah. Setiap percobaan memakai satu jatah sebelum dikirim, termasuk kegagalan dan timeout 12 detik. Cache yang cocok tidak memakai jatah. Tidak ada percobaan ulang atau perpindahan otomatis. Batas ini menghitung panggilan Worker. Tagihan juga bergantung pada token input, tarif model dan perilaku gateway. Kredit Keenable terpisah.

## Rilis dan pemulihan

- Uji di staging dengan D1 dan kunci terpisah. Ikuti [uji kualitas](QA.md#n07--adapter-ai). Saat rilis disetujui, pastikan target benar dan terapkan [migrasi 0007](DATABASE.md#migrasi-0007--kuota-ai) sebelum mengaktifkan chat.
- Untuk Worker publik, kelola variabel nonrahasia di `vars` pada [konfigurasi](../wrangler.public.jsonc). Matikan AI selama rotasi lintas layanan agar kunci lama tidak terkirim ke alamat baru. Verifikasi pemilik endpoint HTTPS. Pasang kunci lewat Workers Secrets atau `pnpm exec wrangler secret put AI_API_KEY -c wrangler.public.jsonc` saat rilis disetujui. Perintah ini dapat menerbitkan versi Worker.
- Aktifkan konfigurasi yang sesuai melalui proses rilis biasa. Pantau respons 429, 503 dan tagihan. Untuk kembali, gunakan `AI_PROVIDER=keenable` dan `KEENABLE_MODE=auto` atau matikan asisten dengan `AI_PROVIDER=off`. Cabut kunci yang sudah tidak dipakai. Pertahankan penghitung harian.
