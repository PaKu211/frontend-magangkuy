import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { expect, it } from "vitest";
import { createApp } from "../apps/api/src/app";
import { sweep } from "../apps/api/src/document-maintenance";
import { samplePdf } from "../apps/web/src/sample-pdf";

it.runIf(process.env.MK_TEST_PASSWORD)(
  "F12 isolates private versions, scans once-written objects and consumes tickets atomically",
  async () => {
    const mf = new Miniflare(
      convertV4MiniflareOptions({
        cf: false,
        modules: true,
        script: "export default {fetch(){return new Response()}}",
        r2Buckets: ["FILES"],
      }),
    );
    try {
      const bucket = await mf.getR2Bucket("FILES");
      const issuer = "https://identity.example.org";
      const api = createApp(async (subject) => ({ issuer, subject }));
      const pdf = new Uint8Array(samplePdf("cv", 1));
      let verdict = "clean";
      const env = {
        AUTH_ENABLED: "true",
        DOCUMENTS_ENABLED: "true",
        DOCUMENT_RATE_SECRET: crypto.randomUUID(),
        CLERK_ISSUER: issuer,
        APP_ORIGIN: "https://example.org",
        DATABASE_URL: `postgres://mk_test_api:${process.env.MK_TEST_PASSWORD}@127.0.0.1:${process.env.PGPORT}/postgres`,
        PRIVATE_DOCUMENTS: bucket,
        PDF_SCANNER: {
          async fetch(request: Request) {
            if (verdict === "offline") throw Error("scanner offline");
            return Response.json({
              clean: verdict === "clean" && (await request.arrayBuffer()).byteLength === pdf.length,
            });
          },
        },
      };
      const call = async (
        path: string,
        method = "GET",
        body?: BodyInit,
        user = "user_A",
        key = crypto.randomUUID(),
        type = method === "PUT" ? "application/pdf" : "application/json",
      ) =>
        api.request(
          path,
          {
            method,
            body: body ?? null,
            headers: {
              "CF-Connecting-IP": "192.0.2.1",
              Authorization: `Bearer ${user}`,
              "Content-Type": type,
              "Idempotency-Key": key,
            },
          },
          env,
        );
      const root = "/api/v1/documents";
      const reserve = (
        path = `${root}/uploads`,
        key = crypto.randomUUID(),
        bytes = pdf.length,
        user = "user_A",
      ) =>
        call(
          path,
          "POST",
          JSON.stringify({ bytes, kind: "cv", mediaType: "application/pdf" }),
          user,
          key,
        );
      async function parse(res: Response) {
        expect(res.status).toBe(201);
        const data = (await res.json()) as {
          uploadUrl: string;
          version: { id: string; documentId: string; revision: number };
        };
        expect(Object.keys(data.version).sort()).toEqual([
          "created",
          "documentId",
          "id",
          "kind",
          "revision",
          "size",
          "state",
        ]);
        return {
          ...data.version,
          url: data.uploadUrl,
          base: `/api/v1/document-versions/${data.version.id}`,
        };
      }
      expect(
        (
          await api.request(
            root,
            { headers: { "CF-Connecting-IP": "192.0.2.1", Authorization: "Bearer user_A" } },
            { ...env, PDF_SCANNER: undefined },
          )
        ).status,
      ).toBe(503);
      const noSource = await api.request(
        root,
        { headers: { Authorization: "Bearer user_A", "X-Forwarded-For": "192.0.2.1" } },
        env,
      );
      expect(noSource.status).toBe(503);
      const key = crypto.randomUUID();
      const first = await Promise.all([
        reserve(undefined, key).then(parse),
        reserve(undefined, key).then(parse),
      ]);
      const v = first[0];
      expect(first[1]).toEqual(v);
      expect((await reserve(undefined, key, 1)).status).toBe(409);
      const path = `${root}/${v.documentId}/versions`;
      const access = `${v.base}/access`,
        confirm = `${v.base}/confirm`;
      expect((await reserve(path, undefined, pdf.length, "user_B")).status).toBe(404);
      expect((await call(v.url, "PUT", pdf, "user_B")).status).toBe(404);
      expect((await call(v.base, "DELETE", undefined, "user_B")).status).toBe(404);
      expect((await call(confirm, "POST")).status).toBe(409);
      expect((await call(v.url, "PUT", pdf.slice(1))).status).toBe(422);
      expect((await call(v.url, "PUT", pdf, undefined, undefined, "text/plain")).status).toBe(415);
      expect((await call(v.url, "PUT", pdf)).status).toBe(204);
      expect((await call(v.url, "PUT", new Uint8Array(pdf.length))).status).toBe(409);
      expect((await call(access, "POST")).status).toBe(404);
      expect(await (await call(confirm, "POST")).json()).toMatchObject({ state: "ready" });
      expect((await call(access, "POST", undefined, "user_B")).status).toBe(404);
      expect(await (await call(root, "GET", undefined, "user_B")).json()).toMatchObject({
        items: [],
      });
      async function ticket() {
        const res = await call(access, "POST");
        expect(res.status).toBe(200);
        return ((await res.json()) as { url: string }).url;
      }
      const url = await ticket();
      expect((await call(url, "GET", undefined, "user_B")).status).toBe(404);
      const reads = await Promise.all([call(url), call(url)]);
      expect(reads.map((r) => r.status).sort()).toEqual([200, 404]);
      expect(
        new Uint8Array((await reads.find((r) => r.ok)?.arrayBuffer()) ?? new ArrayBuffer(0)),
      ).toEqual(pdf);
      const object = (await bucket.list()).objects[0];
      if (!object) throw Error("missing PDF");
      await bucket.put(object.key, new Uint8Array(pdf.length));
      expect((await call(await ticket())).status).toBe(404);
      const revisions = await Promise.all([reserve(path).then(parse), reserve(path).then(parse)]);
      expect(revisions.map((r) => r.revision).sort()).toEqual([2, 3]);
      for (const [index, revision] of revisions.entries()) {
        verdict = index ? "offline" : "infected";
        expect((await call(revision.url, "PUT", pdf)).status).toBe(204);
        expect(await (await call(`${revision.base}/confirm`, "POST")).json()).toMatchObject({
          state: "blocked",
        });
        expect((await call(`${revision.base}/access`, "POST")).status).toBe(404);
      }
      verdict = "clean";
      const invalid = await parse(await reserve(path));
      expect((await call(invalid.url, "PUT", new Uint8Array(pdf.length))).status).toBe(204);
      expect(await (await call(`${invalid.base}/confirm`, "POST")).json()).toMatchObject({
        state: "blocked",
      });
      const pending = await ticket();
      const failedDelete = await api.request(
        v.base,
        {
          method: "DELETE",
          headers: { "CF-Connecting-IP": "192.0.2.1", Authorization: "Bearer user_A" },
        },
        {
          ...env,
          PRIVATE_DOCUMENTS: {
            get: bucket.get.bind(bucket),
            put: bucket.put.bind(bucket),
            async delete() {
              throw Error("storage unavailable");
            },
          },
        },
      );
      expect(failedDelete.status).toBe(503);
      expect(await failedDelete.json()).toEqual({ error: { code: "DOCUMENTS_UNAVAILABLE" } });
      expect((await call(access, "POST")).status).toBe(404);
      expect((await call(pending)).status).toBe(404);
      expect(await bucket.head(object.key)).toBeTruthy();
      const job = {
        DOCUMENT_CLEANUP_ENABLED: "true",
        PRIVATE_DOCUMENTS: bucket,
        CLEANUP_DATABASE_URL: env.DATABASE_URL.replace("mk_test_api", "mk_test_cleanup"),
      };
      expect(await sweep({ ...job, DOCUMENT_CLEANUP_ENABLED: "false" })).toBe(0);
      await expect(sweep({ ...job, CLEANUP_DATABASE_URL: env.DATABASE_URL })).rejects.toThrow(
        "Document maintenance failed",
      );
      const fresh = await parse(await reserve(path));
      expect((await call(fresh.url, "PUT", pdf)).status).toBe(204);
      const before = await bucket.list();
      const batches = await Promise.all([sweep(job), sweep(job)]);
      expect(batches[0] + batches[1]).toBe(1);
      expect(await bucket.head(object.key)).toBeNull();
      expect((await bucket.list()).objects).toHaveLength(before.objects.length - 1);
      expect(await sweep(job)).toBe(0);
      expect(await (await call(`${fresh.base}/confirm`, "POST")).json()).toMatchObject({
        state: "ready",
      });
      expect((await call(v.base, "DELETE")).status).toBe(204);
      expect(await bucket.get(object.key)).toBeNull();
      expect((await call(pending)).status).toBe(404);
      expect((await call(v.base, "DELETE")).status).toBe(204);
      expect((await call(v.url, "PUT", pdf)).status).toBe(404);
      const responses = await Promise.all(Array.from({ length: 30 }, () => call(root)));
      const denied = responses.filter((r) => r.status === 429);
      expect(denied.length).toBeGreaterThan(0);
      expect(responses.every((r) => r.ok || r.status === 429)).toBe(true);
      expect(Number(denied[0]?.headers.get("Retry-After"))).toBeGreaterThan(0);
      expect((await call(root, "GET", undefined, "user_B")).status).toBe(200);
    } finally {
      await mf.dispose();
    }
  },
  60000,
);
