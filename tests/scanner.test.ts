import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { request } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
import { scanner } from "../apps/api/scanner";
import { configuredDocuments } from "../apps/api/src/document-store";
import { samplePdf } from "../apps/web/src/sample-pdf";
import { begin, inspect, limit } from "../packages/contracts/documents";

const pdf = samplePdf("cv", 1);
async function exercise(
  clamd: string,
  run: (
    scan: (bytes: Uint8Array) => Promise<string>,
    setReply: (raw: string) => void,
  ) => Promise<void>,
) {
  const dir = await mkdtemp(`${tmpdir()}/mk-pdf-`);
  const socketPath = `${dir}/scan.sock`;
  const server = scanner(clamd).listen(socketPath);
  try {
    await once(server, "listening");
    let reply: string | undefined;
    const docs = configuredDocuments({
      DOCUMENTS_ENABLED: "true",
      DOCUMENT_RATE_SECRET: crypto.randomUUID(),
      DATABASE_URL: "unused",
      APP_ORIGIN: "https://example.org",
      DOCUMENT_STORAGE: "supabase",
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_BUCKET: "test",
      SUPABASE_STORAGE_SECRET: `sb_secret_${crypto.randomUUID()}`,
      PDF_SCANNER: {
        async fetch(input) {
          if (reply !== undefined)
            return new Response(reply, { headers: { "content-type": "application/json" } });
          const body = Buffer.from(await input.arrayBuffer());
          return new Promise<Response>((resolve, reject) => {
            const req = request(
              {
                socketPath,
                method: input.method,
                path: new URL(input.url).pathname,
                headers: Object.fromEntries(input.headers),
                signal: input.signal,
              },
              (res) => {
                let text = "";
                res.on("data", (chunk) => {
                  text += chunk;
                });
                res.on("end", () =>
                  resolve(
                    new Response(text, {
                      status: res.statusCode ?? 500,
                      headers: { "content-type": res.headers["content-type"] ?? "" },
                    }),
                  ),
                );
              },
            );
            req.on("error", reject);
            req.end(body);
          });
        },
      },
    });
    if (!docs) throw Error("Missing adapter");
    await run(
      async (bytes) => (await inspect(begin([], "cv", bytes.length), bytes, docs.scan)).state,
      (raw) => {
        reply = raw;
      },
    );
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
}

it("T12 requires fresh signatures and an exact INSTREAM verdict", async () => {
  const dir = await mkdtemp(`${tmpdir()}/mk-clam-`);
  const path = `${dir}/clam.sock`;
  const current = `ClamAV 1.5.5/123/${new Date().toUTCString().replace(",", "").replace(" GMT", "")}\0`;
  let version = current,
    verdict = "stream: OK\0";
  let received = Buffer.alloc(0);
  const daemon = createServer((socket) => {
    let data = Buffer.alloc(0);
    socket.on("data", (part) => {
      data = Buffer.concat([data, part]);
      if (data.toString() === "zVERSION\0") socket.end(version);
      else if (data.length >= 14 && data.length === 18 + data.readUInt32BE(10)) {
        received = data;
        socket.end(verdict);
      }
    });
  }).listen(path);
  try {
    await once(daemon, "listening");
    await exercise(path, async (scan, setReply) => {
      expect(await scan(pdf)).toBe("ready");
      expect(received.subarray(0, 10).toString()).toBe("zINSTREAM\0");
      expect(received.subarray(14, -4).equals(pdf)).toBe(true);
      expect(received.readUInt32BE(received.length - 4)).toBe(0);
      for (verdict of [
        "stream: marker FOUND\0",
        "stream: OK",
        "stream: OK\0extra",
        "stream: ERROR\0",
        "x".repeat(513),
      ])
        expect(await scan(pdf)).toBe("blocked");
      verdict = "stream: OK\0";
      for (version of ["ClamAV 1.5.5/1/Mon Jan  1 00:00:00 2024\0", "unknown\0"])
        expect(await scan(pdf)).toBe("blocked");
      daemon.close();
      expect(await scan(pdf)).toBe("blocked");
      for (const raw of [
        '{"clean":false,"clean":true}',
        '{"clean":true,"extra":1}',
        `{"clean":true}${" ".repeat(1024)}`,
      ]) {
        setReply(raw);
        expect(await scan(pdf)).toBe("blocked");
      }
    });
  } finally {
    daemon.close();
    await rm(dir, { recursive: true, force: true });
  }
});

it.runIf(process.env.MK_TEST_CLAMD)(
  "T12 real ClamAV with synthetic marker",
  async () => {
    await exercise(String(process.env.MK_TEST_CLAMD), async (scan) => {
      expect(await scan(pdf)).toBe("ready");
      const end = Buffer.from(pdf).lastIndexOf("%%EOF");
      const max = Buffer.concat([
        pdf.subarray(0, end),
        Buffer.alloc(limit - pdf.length, 32),
        pdf.subarray(end),
      ]);
      expect(await scan(max)).toBe("ready");
      const flagged = Buffer.from(pdf);
      const offset = flagged.indexOf("Mahasiswa Teknologi Informasi");
      expect(offset).toBeGreaterThan(0);
      flagged.write("MK-TEST-SCANNER-MARKER", offset);
      expect(await scan(flagged)).toBe("blocked");
      expect(await scan(pdf)).toBe("ready");
    });
  },
  30000,
);
