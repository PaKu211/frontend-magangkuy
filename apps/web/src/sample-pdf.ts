import { inspect, type Kind, kinds, type Version } from "@mk/contracts/documents";

// Deterministic ASCII-only training files. Never render a user-supplied PDF.
const copy: Record<Kind, string[]> = {
  cv: [
    "Mahasiswa Teknologi Informasi",
    "Minat   /   Pengembangan web dan desain produk",
    "Proyek   /   Portal kegiatan mahasiswa",
    "Keahlian   /   React, TypeScript, Git",
  ],
  portfolio: [
    "Proyek pilihan",
    "01   /   Riset kebutuhan mahasiswa",
    "02   /   Prototipe portal kegiatan kampus",
    "03   /   Uji aksesibilitas antarmuka",
  ],
  transcript: [
    "Ringkasan studi fiktif",
    "Pemrograman web   /   3 SKS",
    "Basis data   /   3 SKS",
    "Bukan transkrip resmi institusi",
  ],
  letter: [
    "Yth. Tim Rekrutmen",
    "Saya ingin mengikuti program magang untuk",
    "mengembangkan pengalaman merancang layanan web.",
    "Terima kasih atas waktu dan pertimbangannya.",
  ],
};
export function sampleCopy(kind: Kind) {
  return copy[kind];
}
export function samplePdf(kind: Kind, revision: number) {
  const lines = copy[kind]
    .map((line, i) => `BT /F 14 Tf 48 ${590 - i * 40} Td (${line}) Tj ET`)
    .join("\n");
  const stream = `0.008 0.196 0.388 rg 0 655 595 187 re f
0.847 1.000 1.000 rg BT /F 15 Tf 48 788 Td (magangkuy    /    SIMULASI) Tj ET
1 1 1 rg BT /F 34 Tf 48 710 Td (${kinds[kind]}    /    v${revision}) Tj ET
0.039 0.133 0.235 rg
${lines}
BT /F 11 Tf 48 48 Td (DOKUMEN CONTOH   /   TIDAK UNTUK DIKIRIM) Tj ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f "];
  for (const [i, o] of objects.entries()) {
    offsets.push(`${String(pdf.length).padStart(10, "0")} 00000 n `);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  }
  return new TextEncoder().encode(
    `${pdf}xref\n0 6\n${offsets.join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`,
  );
}
export function download(kind: Kind, revision: number) {
  const url = URL.createObjectURL(
    new Blob([samplePdf(kind, revision)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `contoh-${kind}-v${revision}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function inspectSample(draft: Version, data: Uint8Array) {
  const expected = samplePdf(draft.kind, draft.revision);
  return inspect(
    draft,
    data,
    async (bytes) => bytes.length === expected.length && expected.every((b, i) => bytes[i] === b),
  );
}
