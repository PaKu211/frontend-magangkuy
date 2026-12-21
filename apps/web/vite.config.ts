import { type Connect, defineConfig } from "vite";
import api from "../api/src/index";

const bridge: Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith("/api/")) return next();
  try {
    const response = await api.request(req.url, { method: req.method ?? "GET" });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch (error) {
    next(error);
  }
};
export default defineConfig({
  plugins: [
    {
      name: "local-public-api",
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
