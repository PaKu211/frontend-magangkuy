// Local integration tests only. No production bindings or real mail delivery.
import worker from "../apps/api/src/public";

const inbox = new Map<string, string[]>();
export default {
  async fetch(request: Request, env: Parameters<typeof worker.fetch>[1]) {
    const url = new URL(request.url);
    if (url.hostname !== "localhost" || url.protocol !== "http:")
      return new Response(null, { status: 403 });
    if (url.pathname === "/test-inbox")
      return Response.json(inbox.get(url.searchParams.get("email") ?? "") ?? []);
    return worker.fetch(request, {
      PERSONAL_DB: env.PERSONAL_DB!,
      ACCOUNT_LIMIT: env.ACCOUNT_LIMIT!,
      EMAIL_FROM: "test@example.invalid",
      ASSETS: env.ASSETS,
      AI_LIMIT: env.AI_LIMIT,
      EMAIL: {
        async send({ text, to }) {
          if (!to.endsWith("@example.invalid") && to !== "synthetic@gmail.com")
            throw Error("Synthetic accounts only");
          inbox.set(to, [...(inbox.get(to) ?? []), text]);
        },
      },
    });
  },
};
