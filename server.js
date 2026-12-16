import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createApi } from "./api.js";
const api = createApi();
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  );
  if (req.url.startsWith("/api/")) return api(req, res);
  const path = req.url.split("?")[0];
  const file = path === "/" ? "/index.html" : path;
  if (/^\/(index\.html|assets\/[\w.-]+\.(js|css|woff2))$/.test(file)) {
    try {
      const data = await readFile(new URL("./dist" + file, import.meta.url));
      res.setHeader(
        "Content-Type",
        {
          woff2: "font/woff2",
          js: "text/javascript",
          html: "text/html",
          css: "text/css",
        }[file.split(".").pop()] + "; charset=utf-8",
      );
      return res.end(data);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(port, "127.0.0.1", () =>
  console.log("Magangkuy http://127.0.0.1:" + port),
);
