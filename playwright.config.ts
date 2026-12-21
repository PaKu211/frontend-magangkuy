import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/tests/*.e2e.ts",
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [320, 390, 768, 1440].map((width) => ({
    name: String(width),
    use: { viewport: { width, height: 900 } },
  })),
  webServer: {
    command: "pnpm exec vite preview apps/web --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4173/api/v1/health",
  },
});
