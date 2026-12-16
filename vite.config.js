import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createApi } from "./api.js";
function install(server) {
  const api = createApi();
  server.middlewares.use((req, res, next) =>
    req.url.startsWith("/api/") ? api(req, res) : next(),
  );
  server.httpServer?.once("close", () => api.close());
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: "magangkuy-api",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
});
