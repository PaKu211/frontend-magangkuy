import { health, healthPath } from "@mk/contracts";
import { Hono } from "hono";

const app = new Hono();
app.get(healthPath, (c) =>
  c.json(health.parse({ status: "ok" }), 200, { "Cache-Control": "no-store" }),
);
app.notFound((c) => c.json({ error: { code: "NOT_FOUND" } }, 404));
export default app;
