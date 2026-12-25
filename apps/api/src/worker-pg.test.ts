import { once } from "node:events";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { convertV4MiniflareOptions, Miniflare, Response as WorkerResponse } from "miniflare";
import { expect, it } from "vitest";
import { samplePdf } from "../../web/src/sample-pdf";
import { scanner } from "../scanner";

it.runIf(process.env.MK_WORKER_BUNDLE && process.env.MK_TEST_PASSWORD)(
  "T01/T11/T12 Worker uses Hyperdrive and isolates accounts, exports and quarantined files",
  async () => {
    const issuer = "https://identity.example.org",
      origin = "https://app.example.org";
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const keys = [{ ...(await exportJWK(publicKey)), kid: "local", alg: "RS256" }];
    const token = (id: string, age = 0, verified = true, role = "student", second = -1) =>
      new SignJWT({
        sid: `sess_${crypto.randomUUID().replaceAll("-", "")}`,
        azp: origin,
        mk_role: role,
        mk_verified: verified,
        fva: [age, second],
      })
        .setProtectedHeader({ alg: "RS256", kid: "local" })
        .setSubject(`user_${id}`)
        .setIssuer(issuer)
        .setIssuedAt()
        .setNotBefore("0s")
        .setExpirationTime("1m")
        .sign(privateKey);
    const clamd = process.env.MK_TEST_CLAMD;
    const socket = join(dirname(String(process.env.MK_WORKER_BUNDLE)), "http.sock");
    const worker = (ca: string, withScanner = true) =>
      new Miniflare(
        convertV4MiniflareOptions({
          cf: false,
          modules: true,
          compatibilityDate: "2026-01-01",
          compatibilityFlags: ["nodejs_compat"],
          script: readFileSync(String(process.env.MK_WORKER_BUNDLE), "utf8"),
          bindings: {
            CLERK_ISSUER: issuer,
            APP_ORIGIN: origin,
            AUTH_ENABLED: "true",
            PERSONAL_ENABLED: "true",
            PARTNER_ENABLED: "true",
            CAMPUS_ENABLED: "true",
            INTERNAL_DEMO_ENABLED: "false",
            CATALOG_ENABLED: "true",
            DOCUMENTS_ENABLED: "true",
            DOCUMENT_RATE_SECRET: crypto.randomUUID(),
          },
          r2Buckets: ["PRIVATE_DOCUMENTS"],
          serviceBindings: withScanner
            ? { PDF_SCANNER: { external: { address: `unix:${socket}`, http: {} } } }
            : {},
          hyperdrives: {
            HYPERDRIVE: `postgres://mk_test_api:${process.env.MK_TEST_PASSWORD}@127.0.0.1:${process.env.PGPORT}/mk_worker?sslmode=verify-full&sslrootcert=${encodeURIComponent(ca)}`,
          },
          outboundService: async (request) =>
            request.url === `${issuer}/.well-known/jwks.json`
              ? WorkerResponse.json({ keys })
              : new WorkerResponse(null, { status: 403 }),
        }),
      );
    const rejected = worker(String(process.env.MK_TEST_OTHER_CA), false);
    try {
      expect(
        (
          await rejected.dispatchFetch(`${origin}/api/v1/documents`, {
            headers: { Authorization: "Bearer synthetic" },
          })
        ).status,
      ).toBe(503);
      const failure = await rejected.dispatchFetch(`${origin}/api/v1/listings?limit=1`);
      expect(failure.status).toBe(503);
      expect(await failure.json()).toEqual({ error: { code: "CATALOG_UNAVAILABLE" } });
    } finally {
      await rejected.dispose();
    }
    const server = scanner(clamd ?? `${socket}.offline`).listen(socket);
    const mf = worker(String(process.env.NODE_EXTRA_CA_CERTS));
    try {
      await once(server, "listening");
      const call = (path: string, jwt?: string) =>
        mf.dispatchFetch(`${origin}/api/v1/${path}`, {
          headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
        });
      expect((await call("me")).status).toBe(401);
      for (const route of ["me", "me/dashboard", "me/bookmarks", "applications"]) {
        expect((await call(route, await token("Applicant", 0, false))).status).toBe(401);
      }
      for (const [role, subject, routes] of [
        ["company", "Interviewer", ["partner/drafts", "partner/assigned"]],
        [
          "campus_admin",
          "Admin",
          [
            "me/publishing",
            `campuses/${process.env.MK_TEST_CAMPUS}/staffing`,
            `campuses/${process.env.MK_TEST_CAMPUS}/reviews`,
          ],
        ],
      ] as const) {
        const verified = await token(subject, 0, true, role, 0);
        const stale = await token(subject, 0, true, role, 10);
        const wrong = await token(subject, 0, true, "student", 0);
        const unassigned = await token("Applicant", 0, true, role, 0);
        for (const route of routes) {
          for (const jwt of [wrong, stale, unassigned])
            expect((await call(route, jwt)).status, route).toBe(403);
          expect((await call(route, verified)).status, route).toBe(200);
        }
      }
      const listings = await call("listings?limit=1");
      expect(listings.status).toBe(200);
      expect(await listings.json()).toMatchObject({
        persistent: true,
        items: [{ id: expect.any(String) }],
      });
      const a = await token("Owner"),
        b = await token("Applicant");
      const profile = async (jwt: string) => {
        const response = await call("me", jwt);
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toContain("no-store");
        return ((await response.json()) as { data: { id: string } }).data.id;
      };
      const first = await profile(a);
      expect(first).toBeTruthy();
      expect(await profile(b)).not.toBe(first);
      expect(await profile(a)).toBe(first);
      // A new session for the same subject must recover application history, not tab state.
      const write = (path: string, body?: object) =>
        mf.dispatchFetch(`${origin}/api/v1/${path}`, {
          method: body ? "POST" : "PUT",
          headers: {
            Authorization: `Bearer ${b}`,
            Origin: origin,
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
            "If-Match": '"1"',
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
      const listing = process.env.MK_TEST_LISTING;
      expect((await write(`me/bookmarks/${listing}`)).status).toBe(204);
      const created = await write("applications/external", {
        title: "Design",
        company: "Studio",
        status: "preparing",
        sourceUrl: "https://example.org/worker",
      });
      expect(created.status).toBe(201);
      const events = `${created.headers.get("location")?.slice(8)}/events`;
      expect((await write(events, { toStatus: "submitted" })).status).toBe(200);
      expect((await call(events, a)).status).toBe(404);
      expect((await call(events)).status).toBe(401);
      expect(await (await call("me/bookmarks", a)).json()).toMatchObject({ items: [] });
      const returning = await token("Applicant");
      expect(await (await call("me/bookmarks", returning)).json()).toMatchObject({
        items: [{ id: listing }],
      });
      expect(await (await call(events, returning)).json()).toMatchObject({
        items: expect.arrayContaining([
          expect.objectContaining({ toStatus: "submitted", origin: "self" }),
        ]),
      });
      expect(await (await call("me/dashboard", returning)).json()).toMatchObject({
        counts: { bookmarks: 1, submitted: 1 },
      });
      const path = "me/privacy-requests";
      const key = crypto.randomUUID();
      const submit = (jwt: string) =>
        mf.dispatchFetch(`${origin}/api/v1/${path}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            Origin: origin,
            "Content-Type": "application/json",
            "Idempotency-Key": key,
          },
          body: JSON.stringify({ kind: "export", format: "csv" }),
        });
      const refused = await submit(await token("Owner", 5));
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ error: { code: "REVERIFICATION_REQUIRED" } });
      const receipt = await submit(a);
      expect(receipt.status).toBe(202);
      const { data } = (await receipt.json()) as { data: { id: string } };
      expect(data.id).toBeTruthy();
      expect(await (await submit(a)).json()).toMatchObject({ data: { id: data.id } });
      expect((await call(`${path}/${data.id}`, b)).status).toBe(404);
      expect((await call(`${path}/${data.id}`, a)).status).toBe(200);
      if (clamd) {
        await checkDocument(mf, origin, a, b, "clean");
        await checkDocument(mf, origin, a, b, "marker");
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await checkDocument(mf, origin, a, b, "offline");
    } finally {
      if (server.listening) server.close();
      await mf.dispose();
    }
  },
  30000,
);

async function checkDocument(
  mf: Miniflare,
  origin: string,
  owner: string,
  other: string,
  scenario: "clean" | "marker" | "offline",
) {
  const post = (url: string, jwt = owner, body?: object) =>
    mf.dispatchFetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${jwt}`,
        Origin: origin,
        "CF-Connecting-IP": "192.0.2.5",
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const blocked = scenario !== "clean";
  const pdf = Buffer.from(samplePdf("cv", 1));
  if (scenario === "marker")
    pdf.write("MK-TEST-SCANNER-MARKER", pdf.indexOf("Mahasiswa Teknologi Informasi"));
  const reserved = await post(`${origin}/api/v1/documents/uploads`, owner, {
    bytes: pdf.length,
    kind: "cv",
    mediaType: "application/pdf",
  });
  expect(reserved.status).toBe(201);
  const { version, uploadUrl } = (await reserved.json()) as {
    version: { state: string; id: string };
    uploadUrl: string;
  };
  expect(version.state).toBe("quarantine");
  expect(uploadUrl).toBe(`${origin}/api/v1/document-uploads/${version.id}`);
  const put = await mf.dispatchFetch(uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${owner}`,
      Origin: origin,
      "CF-Connecting-IP": "192.0.2.5",
      "Content-Type": "application/pdf",
    },
    body: pdf,
  });
  expect(put.status).toBe(204);
  const base = `${origin}/api/v1/document-versions/${version.id}`;
  expect((await post(`${base}/access`)).status).toBe(404);
  const result = await post(`${base}/confirm`);
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({ state: blocked ? "blocked" : "ready" });
  expect((await post(`${base}/access`, other)).status).toBe(404);
  const ticket = await post(`${base}/access`);
  expect(ticket.status).toBe(blocked ? 404 : 200);
  if (blocked) return;
  const { url } = (await ticket.json()) as { url: string };
  expect(/^\/api\/v1\/document-downloads\/[a-f0-9-]{36}$/.test(url)).toBe(true);
  const download = (jwt = owner) =>
    mf.dispatchFetch(new URL(url, origin).href, {
      headers: { Authorization: `Bearer ${jwt}`, "CF-Connecting-IP": "192.0.2.5" },
    });
  expect((await download(other)).status).toBe(404);
  const file = await download();
  expect(file.status).toBe(200);
  expect(Buffer.from(await file.arrayBuffer()).equals(pdf)).toBe(true);
  expect((await download()).status).toBe(404);
}
