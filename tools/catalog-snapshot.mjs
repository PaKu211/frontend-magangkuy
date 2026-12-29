import { mkdir, writeFile } from "node:fs/promises";

export function snapshot(data) {
  if (
    !data?.persistent ||
    !Array.isArray(data.items) ||
    !data.items.length ||
    !data.items.every(
      (job) =>
        typeof job?.id === "string" &&
        /^[a-f0-9-]{36}$/i.test(job.id) &&
        typeof job.title === "string" &&
        job.title.trim() &&
        typeof job.live?.url === "string" &&
        /^https:\/\/jobs\.smartrecruiters\.com\/(Grab|BoschGroup|CarousellGroup)\/\d{8,20}$/.test(
          job.live.url,
        ),
    )
  )
    throw Error("Format katalog publik berubah. Periksa sumber sebelum melanjutkan.");
  return { items: data.items, persistent: true, nextCursor: null };
}

if (import.meta.main) {
  const response = await fetch("https://magangkuy.xyz/api/v1/listings", {
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error(`Katalog publik HTTP ${response.status}`);
  const data = snapshot(await response.json());
  await mkdir(".wrangler", { recursive: true });
  await writeFile(".wrangler/catalog-local.json", JSON.stringify(data));
  console.log(`Salinan lokal berisi ${data.items.length} posisi. AI dinonaktifkan.`);
}
