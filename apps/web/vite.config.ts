import { readFileSync } from "node:fs";
import { type Connect, defineConfig, loadEnv } from "vite";
import api from "../api/src/index";
import staging from "../api/src/staging";
import { requestLimit, responseBytes } from "./api-bridge";

const env = loadEnv("development", import.meta.dirname, [
  "AUTH_ENABLED",
  "IMPORT_ENABLED",
  "INTERNAL_DEMO_ENABLED",
  "PARTNER_ENABLED",
  "CAMPUS_ENABLED",
  "PERSONAL_ENABLED",
  "CATALOG_ENABLED",
  "APP_ORIGIN",
  "CLERK_ISSUER",
  "DATABASE_URL",
  "VITE_PERSONAL_WORKSPACE_ENABLED",
]);
const relayMetadata = new Set(["/agent-manifest.json", "/relay.network.json", "/links.json"]);
for (const dir of ["planning-12", "planning-16", "employer-evidence"]) {
  relayMetadata.add(`/relay-peers/${dir}/agent-manifest.json`);
  relayMetadata.add(`/relay-peers/${dir}/${dir.replace("-", "_")}.network.json`);
}
const bridge: Connect.NextHandleFunction = async (req, res, next) => {
  const path = req.url?.split("?")[0] ?? "";
  if (relayMetadata.has(path)) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  }
  if (!req.url?.startsWith("/api/")) return next();
  try {
    const headers = new Headers();
    for (const name of [
      "authorization",
      "origin",
      "sec-fetch-site",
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
    const relay = req.url.startsWith("/api/v1/relay/listings");
    const response = await (relay ? staging : api).request(
      req.url,
      { method: req.method ?? "GET", headers, ...(size ? { body: Buffer.concat(chunks) } : {}) },
      relay ? { DEMO_SOURCE: "fixture", CATALOG_ENABLED: "false" } : env,
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await responseBytes(response));
  } catch (error) {
    next(error);
  }
};
const assetHeaders = Object.fromEntries(
  readFileSync(new URL("./public/_headers", import.meta.url), "utf8")
    .trim()
    .replace(/\r?\n\r?\n[\s\S]*$/, "")
    .split("\n")
    .slice(1)
    .map((line) => {
      const index = line.indexOf(":");
      return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
    }),
);
// WebKit upgrades loopback scripts to HTTPS even on the HTTP-only preview server.
const csp = "Content-Security-Policy";
export default defineConfig({
  preview: {
    host: "127.0.0.1",
    headers: {
      ...assetHeaders,
      [csp]: assetHeaders[csp]?.replace("; upgrade-insecure-requests", "") ?? "",
    },
  },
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
  server: { host: "127.0.0.1", port: 3000, strictPort: true },
  esbuild: { jsx: "automatic" },
});
