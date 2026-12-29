// Isolated from deployable builds. Never write the fake identity provider to apps/web/dist.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, preview } from "vite";

const outDir = await mkdtemp(join(tmpdir(), "mk-auth-"));
let server;
try {
  const config = { root: "apps/web", mode: "account", build: { outDir } };
  await build({
    ...config,
    envFile: false,
    define: {
      "import.meta.env.VITE_CLERK_PUBLISHABLE_KEY": JSON.stringify("synthetic"),
      "import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED": JSON.stringify("true"),
      "import.meta.env.VITE_INTERNAL_DEMO_ENABLED": JSON.stringify("true"),
      "import.meta.env.VITE_CATALOG_ORIGIN": JSON.stringify("https://catalog.example"),
    },
    resolve: { alias: { "@clerk/react": resolve("apps/web/tests/clerk.tsx") } },
  });
  server = await preview({ ...config, preview: { port: 4186, strictPort: true } });
  const child = spawn(
    "playwright",
    [
      "test",
      "--output=test-results/login",
      "account-login.e2e.ts",
      "--project=320",
      "--project=768",
    ],
    {
      stdio: "inherit",
      env: { ...process.env, MK_LOGIN_E2E: "1" },
    },
  );
  process.exitCode = await new Promise((done) => child.once("exit", (code) => done(code ?? 1)));
} finally {
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}
