import { type Connect, defineConfig, loadEnv } from "vite";
import api from "../api/src/index";
import { requestLimit, responseBytes } from "./api-bridge";

const bindings = (mode: string) =>
  loadEnv(mode, import.meta.dirname, [
    "AUTH_ENABLED",
    "IMPORT_ENABLED",
    "PARTNER_ENABLED",
    "RECRUITMENT_ENABLED",
    "CAMPUS_ENABLED",
    "PERSONAL_ENABLED",
    "CATALOG_ENABLED",
    "APP_ORIGIN",
    "CLERK_ISSUER",
    "DATABASE_URL",
    "VITE_PERSONAL_WORKSPACE_ENABLED",
  ]);
const bridge =
  (env: Record<string, string>): Connect.NextHandleFunction =>
  async (req, res, next) => {
    if (!req.url?.startsWith("/api/")) return next();
    try {
      const headers = new Headers();
      for (const name of [
        "authorization",
        "origin",
        "if-match",
        "content-type",
        "idempotency-key",
      ]) {
        const value = req.headers[name];
        if (typeof value === "string") headers.set(name, value);
      }
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > requestLimit(req.url, req.method)) {
          res.writeHead(413, {
            "Content-Type": "application/json",
            "Cache-Control": "private, no-store",
          });
          res.end(JSON.stringify({ error: { code: "TOO_LARGE" } }));
          return;
        }
        chunks.push(chunk);
      }
      const response = await api.request(
        req.url,
        { method: req.method ?? "GET", headers, ...(size ? { body: Buffer.concat(chunks) } : {}) },
        env,
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await responseBytes(response));
    } catch (error) {
      next(error);
    }
  };
export default defineConfig(({ mode }) => ({
  plugins: [
    {
      name: "local-api",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          if (mode === "lab" || mode === "demo") return html;
          return html
            .replace("/src/main.tsx", "/src/recruitment.tsx")
            .replace("Magangkuy · Jelajah", "Magangkuy · Rekrutmen");
        },
      },
      configureServer(s) {
        s.middlewares.use(bridge(bindings(mode)));
      },
      configurePreviewServer(s) {
        s.middlewares.use(bridge(bindings(mode)));
      },
    },
  ],
  server: { host: "127.0.0.1", strictPort: true },
  esbuild: { jsx: "automatic" },
}));
