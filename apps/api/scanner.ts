import { createServer } from "node:http";
import { createConnection } from "node:net";
import { isAbsolute } from "node:path";
import { checkPdf, limit } from "@mk/contracts/documents";

// One null-terminated clamd reply per connection. Never pass a client path to clamd.
async function command(path: string, signal: AbortSignal, pdf?: Buffer) {
  const socket = createConnection({ path, signal });
  try {
    if (pdf) {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(pdf.length);
      socket.write("zINSTREAM\0");
      socket.write(length);
      socket.write(pdf);
      socket.write(Buffer.alloc(4));
    } else socket.write("zVERSION\0");
    let reply = "";
    for await (const chunk of socket) {
      reply += chunk.toString("latin1");
      if (reply.length > 512) throw Error("Invalid reply");
    }
    return reply;
  } finally {
    socket.destroy();
  }
}

export function scanner(path: string) {
  if (!isAbsolute(path)) throw Error("Absolute clamd socket path required");
  const server = createServer(async (req, res) => {
    const finish = (status: number, clean = false) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        Connection: "close",
      });
      res.end(JSON.stringify({ clean }));
    };
    if (req.method !== "POST" || req.url !== "/v1/scan") return finish(404);
    if (req.headers["content-type"] !== "application/pdf" || req.headers["content-encoding"])
      return finish(415);
    const size = Number(req.headers["content-length"]);
    if (!Number.isInteger(size) || size < 1 || size > limit) return finish(413);
    const controller = new AbortController();
    const timer = setTimeout(() => res.destroy(), 9000);
    res.once("close", () => {
      clearTimeout(timer);
      controller.abort();
    });
    try {
      const chunks: Buffer[] = [];
      for await (const part of req) chunks.push(part);
      const pdf = Buffer.concat(chunks);
      try {
        checkPdf(pdf, size);
      } catch {
        return finish(422);
      }
      // FailIfCvdOlderThan only runs at startup. Check the loaded database on every scan.
      const version = await command(path, controller.signal);
      const date = /^ClamAV [\d.]+\/\d+\/([A-Za-z0-9 :]+)\0$/.exec(version)?.[1];
      const age = Date.now() - Date.parse(`${date} UTC`);
      if (!date || !(age >= 0 && age <= 72 * 3600_000)) return finish(503);
      const verdict = await command(path, controller.signal, pdf);
      if (verdict === "stream: OK\0") return finish(200, true);
      return finish(/^stream: [^\0]+ FOUND\0$/.test(verdict) ? 200 : 503);
    } catch {
      if (!res.destroyed) finish(503);
    }
  });
  server.maxConnections = 4;
  server.setTimeout(9000);
  return server;
}

if (import.meta.main) {
  const { SCANNER_SOCKET, CLAMD_SOCKET } = process.env;
  if (!SCANNER_SOCKET || !isAbsolute(SCANNER_SOCKET) || !CLAMD_SOCKET)
    throw Error("Private sockets required");
  process.umask(0o077);
  scanner(CLAMD_SOCKET).listen(SCANNER_SOCKET);
}
