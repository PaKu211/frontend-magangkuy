import { defineConfig } from "@playwright/test";

const chromiumOptions = process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH }
  : {};
const browserProjects = process.env.PLAYWRIGHT_CHROMIUM_ONLY
  ? []
  : (["firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      testMatch:
        /[\\/](web|external|partner|campus|guide|role-portal|publishing|workspace|workspace-account)\.e2e\.ts$/,
      use: { browserName, viewport: { width: 390, height: 900 } },
    }));
export default defineConfig({
  testMatch: "**/tests/*.e2e.ts",
  workers: 3,
  use: { baseURL: process.env.MK_LOGIN_E2E ? "http://127.0.0.1:4186" : "http://127.0.0.1:4173" },
  projects: [
    ...[320, 390, 768, 1440].map((width) => ({
      name: String(width),
      use: { viewport: { width, height: 900 }, launchOptions: chromiumOptions },
      testIgnore: "**/performance.lab.ts",
    })),
    ...browserProjects,
    {
      name: "lab",
      testMatch: "**/tests/performance.lab.ts",
      use: { launchOptions: chromiumOptions, viewport: { width: 390, height: 900 } },
    },
  ],
  webServer: process.env.MK_LOGIN_E2E
    ? []
    : {
        command: "npm exec -- vite preview apps/web --host 127.0.0.1 --strictPort",
        url: "http://127.0.0.1:4173/api/v1/health",
      },
});
