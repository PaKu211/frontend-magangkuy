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
      ...env,
      EMAIL: {
        async send({ text, to }) {
          if (!to.endsWith("@example.invalid")) throw Error("Synthetic accounts only");
          inbox.set(to, [...(inbox.get(to) ?? []), text]);
        },
      },
    });
  },
};
