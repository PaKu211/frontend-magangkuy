// Never accept an Error, request, URL or free-form context from the caller.
export type Monitoring = {
  SENTRY_DSN?: string;
  SENTRY_ENVIRONMENT?: string;
  SENTRY_RELEASE?: string;
  SENTRY_SAMPLE_RATE?: string;
};
type Kind = "api_failure" | "catalog_failure" | "ui_exception" | "ui_rejection" | "cleanup_failure";
export function monitor(config: Monitoring, transport = fetch) {
  const { SENTRY_DSN: dsn, SENTRY_ENVIRONMENT: environment, SENTRY_RELEASE: release } = config;
  const match = dsn?.match(
    /^https:\/\/([a-f0-9]{32})@(o[0-9]+\.ingest(?:\.[a-z]+)?\.sentry\.io)\/([0-9]+)$/,
  );
  const rate = Number(config.SENTRY_SAMPLE_RATE ?? "0.05");
  if (
    !match ||
    !["demo", "staging", "production"].includes(environment ?? "") ||
    !release ||
    !/^([a-f0-9]{7,40})$/.test(release) ||
    !(rate > 0 && rate <= 1)
  )
    return;
  const endpoint = `https://${match[2]}/api/${match[3]}/envelope/`;
  return async (kind: Kind, correlation?: string) => {
    if (Math.random() >= rate) return;
    const event_id = crypto.randomUUID().replaceAll("-", "");
    const event = {
      event_id,
      environment,
      release,
      level: "error",
      platform: "javascript",
      message: kind,
      timestamp: Date.now() / 1000,
      tags: {
        component: kind,
        request_id: correlation && /^[a-f0-9]{32}$/.test(correlation) ? correlation : event_id,
      },
    };
    const body = `${[{ event_id, dsn }, { type: "event" }, event].map((x) => JSON.stringify(x)).join("\n")}\n`;
    try {
      const r = await transport(endpoint, {
        method: "POST",
        body,
        credentials: "omit",
        redirect: "manual",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(2500),
      });
      await r.body?.cancel();
    } catch {
      /* A telemetry failure must never block the underlying operation. */
    }
  };
}
