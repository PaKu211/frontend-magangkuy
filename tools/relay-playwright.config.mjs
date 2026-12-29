import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../tests",
  testMatch: "peers.e2e.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "pnpm dev",
    cwd: "..",
    url: "http://127.0.0.1:3000/relay/",
    reuseExistingServer: true,
  },
});
