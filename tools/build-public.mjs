import { copyFile, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

const pilot = process.argv.includes("--clerk-pilot");
const directory = pilot ? "dist-pilot" : "dist-public";
const output = "apps/web/" + directory;
await build({
  root: "apps/web",
  mode: "public",
  envFile: false,
  publicDir: false,
  define: {
    "import.meta.env.VITE_CLERK_PILOT": JSON.stringify(pilot ? "yes" : "no"),
    "import.meta.env.VITE_CLERK_PUBLISHABLE_KEY": '""',
    "import.meta.env.VITE_PERSONAL_WORKSPACE_ENABLED": "false",
    "import.meta.env.VITE_INTERNAL_DEMO_ENABLED": "false",
  },
  build: { outDir: directory, emptyOutDir: true },
});
for (const name of ["mark.svg", "hero-campus.jpg", "journey.svg"])
  await copyFile(`apps/web/public/${name}`, `${output}/${name}`);
const index = `${output}/index.html`;
await writeFile(
  index,
  (await readFile(index, "utf8"))
    .replaceAll(
      "Jelajahi lowongan magang, kelola lamaran, dokumen, pengingat, serta simulasi ruang mitra dan kampus dalam satu aplikasi.",
      "Cari dan bandingkan lowongan magang di Indonesia. Catat perkembangan lamaran di berbagai perangkat dengan akun Magangkuy.",
    )
    .replace('<meta name="robots" content="noindex">', ""),
);
