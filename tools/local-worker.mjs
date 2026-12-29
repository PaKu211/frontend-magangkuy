// Local entrypoint only. Keep account requests on the local D1 binding.
import catalog from "../.wrangler/catalog-local.json";
import worker from "../apps/api/src/public";

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
      return new Response(null, { status: 404 });
    if (request.method === "GET" && url.pathname === "/api/v1/listings")
      return Response.json(catalog, { headers: { "Cache-Control": "no-store" } });
    return worker.fetch(request, { ...env, AI_PROVIDER: "off", KEENABLE_MODE: "off" }, ctx);
  },
};
