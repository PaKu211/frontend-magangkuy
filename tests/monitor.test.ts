import { describe, expect, it } from "vitest";
import { monitor } from "../packages/contracts/monitor";

describe("Sentry envelope adapter", () => {
  it("sends an allowlisted synthetic category and request ID only", async () => {
    const bodies: string[] = [];
    const urls: string[] = [];
    const transport: typeof fetch = async (input, init) => {
      urls.push(String(input));
      bodies.push(String(init?.body ?? ""));
      return new Response(null, { status: 202 });
    };
    const send = monitor(
      {
        SENTRY_DSN: `https://${"a".repeat(32)}@o123.ingest.de.sentry.io/456`,
        SENTRY_ENVIRONMENT: "demo",
        SENTRY_RELEASE: "abcdef1",
        SENTRY_SAMPLE_RATE: "1",
      },
      transport,
    );
    expect(send).toBeDefined();
    await send?.("api_failure", "b".repeat(32));
    expect(urls).toEqual(["https://o123.ingest.de.sentry.io/api/456/envelope/"]);
    const lines = bodies[0]
      ?.trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines?.[2]).toMatchObject({
      environment: "demo",
      release: "abcdef1",
      message: "api_failure",
      tags: { component: "api_failure", request_id: "b".repeat(32) },
    });
    expect(bodies[0]).not.toContain("student@example.test");
  });

  it("keeps delivery disabled at zero sample rate or invalid environment", async () => {
    let calls = 0;
    const transport: typeof fetch = async () => {
      calls += 1;
      return new Response(null, { status: 202 });
    };
    const base = {
      SENTRY_DSN: `https://${"a".repeat(32)}@o123.ingest.de.sentry.io/456`,
      SENTRY_RELEASE: "abcdef1",
    };
    expect(
      monitor({ ...base, SENTRY_ENVIRONMENT: "demo", SENTRY_SAMPLE_RATE: "0" }, transport),
    ).toBeUndefined();
    expect(
      monitor({ ...base, SENTRY_ENVIRONMENT: "local", SENTRY_SAMPLE_RATE: "1" }, transport),
    ).toBeUndefined();
    expect(calls).toBe(0);
  });
});
