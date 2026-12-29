import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { convertV4MiniflareOptions, Miniflare, Response } from "miniflare";
import { build } from "vite";

test("Worker uses D1 once for a cache hit and rejects another task at quota", async () => {
  const config = JSON.parse(readFileSync("wrangler.public.jsonc", "utf8"));
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    build: {
      write: false,
      lib: { entry: config.main, formats: ["es"] },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });
  const job = {
    uuid: "00000000-0000-4000-8000-000000000010",
    id: "12345678",
    company: { identifier: "Grab", name: "Contoh" },
    location: { country: "id" },
    name: "Intern",
    typeOfEmployment: { id: "intern" },
    releasedDate: "2026-12-01T00:00:00Z",
    active: true,
    visibility: "PUBLIC",
    jobAd: { sections: { jobDescription: { text: "Testing." } } },
  };
  let count = 0;
  const { namespace_id, simple } = config.ratelimits.find((r) => r.name === "AI_LIMIT");
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      cf: false,
      modules: true,
      script: bundle.output[0].code,
      compatibilityDate: config.compatibility_date,
      d1Databases: ["PERSONAL_DB"],
      ratelimits: { AI_LIMIT: { namespace_id, simple } },
      bindings: {
        AI_PROVIDER: "openrouter-free",
        OPENROUTER_API_KEY: "synthetic",
        AI_DAILY_LIMIT: "1",
      },
      async outboundService(req) {
        if (req.url.includes("/postings?")) return Response.json({ content: [job] });
        if (req.url.endsWith("/postings/12345678")) return Response.json(job);
        assert.equal(req.url, "https://openrouter.ai/api/v1/chat/completions");
        const body = await req.json();
        assert.equal(body.model, "openrouter/free");
        assert.deepEqual(body.provider.max_price, { prompt: 0, completion: 0, request: 0 });
        count++;
        return Response.json({
          choices: [{ finish_reason: "stop", message: { content: "Contoh." } }],
        });
      },
    }),
  );
  try {
    const db = await mf.getD1Database("PERSONAL_DB");
    await db.prepare(readFileSync("packages/db/personal-d1/0007_ai_daily.sql", "utf8")).run();
    const origin = "https://local.example";
    for (const task of ["summary", "summary", "check"]) {
      const result = await mf.dispatchFetch(`${origin}/api/v1/listings/${job.uuid}/${task}`, {
        method: "POST",
        headers: { Origin: origin, "X-Magangkuy-Action": "summary" },
      });
      assert.equal(result.status, task === "check" ? 429 : 200);
      assert.deepEqual(
        await result.json(),
        task === "check" ? { error: { code: "AI_DAILY_LIMIT" } } : { summary: "Contoh." },
      );
    }
    assert.equal(count, 1);
  } finally {
    await mf.dispose();
  }
});
