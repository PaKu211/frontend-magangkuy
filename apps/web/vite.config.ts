import { type Connect, defineConfig, loadEnv } from "vite";
import api from "../api/src/index";

const env = loadEnv("development", import.meta.dirname, [
  "AUTH_ENABLED",
  "IMPORT_ENABLED",
  "PARTNER_ENABLED",
  "CAMPUS_ENABLED",
  "PERSONAL_ENABLED",
  "APP_ORIGIN",
  "CLERK_ISSUER",
  "DATABASE_URL",
]);
const bridge: Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith("/api/")) return next();
  try {
    const headers = new Headers();
    for (const name of ["authorization", "origin", "if-match", "content-type", "idempotency-key"]) {
      const value = req.headers[name];
      if (typeof value === "string") headers.set(name, value);
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (
        size >
        (req.url.split("?")[0] === "/api/v1/imports/preview"
          ? 50000
          : /^\/api\/v1\/(partner\/|applications\/external|applications\/[^/]+\/notes|notes\/)/.test(
                req.url,
              )
            ? 32000
            : 4096)
      ) {
        res.writeHead(413);
        res.end();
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
    res.end(await response.text());
  } catch (error) {
    next(error);
  }
};
export default defineConfig({
  plugins: [
    {
      name: "local-api",
      configureServer(s) {
        s.middlewares.use(bridge);
      },
      configurePreviewServer(s) {
        s.middlewares.use(bridge);
      },
    },
  ],
  server: { host: "127.0.0.1", strictPort: true },
  esbuild: { jsx: "automatic" },
});
