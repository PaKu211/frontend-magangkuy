import { expect, test } from "@playwright/test";

test("Relay browser executes published peer agent on caller's local scripted router", async ({
  page,
}) => {
  type ModelCall = {
    model: string;
    messages: { content: unknown }[];
    tools: { function: { name: string } }[];
  };
  const modelCalls: ModelCall[] = [];
  const peerRequests: { url: string; headers: Record<string, string> }[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/relay-peers/"))
      peerRequests.push({ url: req.url(), headers: req.headers() });
  });
  await page.addInitScript(() =>
    sessionStorage.setItem("nsweb-byok-key", "local-scripted-test-token"),
  );
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
  );
  await page.route("https://api.otari.ai/api/v1/chat/completions", async (route) => {
    const body: ModelCall = route.request().postDataJSON();
    modelCalls.push(body);
    const previous = modelCalls.length;
    let call: { name: string | undefined; arguments: string };
    if (previous === 1) call = { name: "website_read_comparison", arguments: "{}" };
    else if (previous === 4)
      call = {
        name: "evidence_review",
        arguments: JSON.stringify({ request: "Check supervision: unknown." }),
      };
    else if (previous === 2)
      call = {
        name: body.tools.find((t) => t.function.name !== "website_read_comparison")?.function.name,
        arguments: JSON.stringify({
          request:
            "Compare Product Designer, duration 12 weeks, supervision unknown, against my personal 12-week preference.",
        }),
      };
    else
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: `data: ${JSON.stringify({ choices: [{ delta: { content: "The personal 12-week planning peer was consulted." }, finish_reason: "stop" }], model: "scripted-local" })}\n\ndata: [DONE]\n\n`,
      });
    const sse = `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: `call-${previous}`, type: "function", function: { name: call.name, arguments: call.arguments } }] }, finish_reason: null }], model: "scripted-local" })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "tool_calls" }], model: "scripted-local" })}\n\ndata: [DONE]\n\n`;
    return route.fulfill({ status: 200, contentType: "text/event-stream", body: sse });
  });
  await page.goto("/relay?lang=en");
  await expect(page.locator("#relay-evidence")).toBeAttached();
  await expect(page.getByText(/website actions connected/)).toBeAttached();
  await page.locator("#ns-input").fill("Compare this internship to my 12-week plan.");
  await page.locator("#ns-send").press("Enter");
  await expect(
    page.getByText("The personal 12-week planning peer was consulted.", { exact: true }).first(),
  ).toBeVisible({ timeout: 15000 });
  expect(peerRequests.some((x) => x.url.includes("/relay-peers/planning-12/"))).toBe(true);
  expect(peerRequests.every((x) => !x.headers.authorization && !x.headers.cookie)).toBe(true);
  expect(modelCalls.length).toBeGreaterThanOrEqual(3);
  const report = page.getByRole("region", { name: "Last agent run" });
  await expect(report).toContainText("12 weeks: replied");
  await expect(report).toContainText("Evidence review: replied");
  await expect.poll(() => modelCalls.length).toBeGreaterThanOrEqual(6);
  await expect(report).toContainText("16 weeks: not called");
  await expect(report).toContainText("Employer evidence: not called");
  expect(modelCalls.every((x) => x.model === "alibaba/qwen3.8-flash")).toBe(true);
  expect(
    modelCalls.some((x) =>
      x.messages.some((m) => String(m.content || "").includes("selectedWeeks")),
    ),
  ).toBe(true);
  expect(modelCalls.every((x) => !JSON.stringify(x).includes("Authorization"))).toBe(true);

  await page.locator("#ns-input").fill("Thanks");
  await page.locator("#ns-send").click();
  await expect(report).toContainText("Evidence review: not called");
  await expect(report).toContainText("12 weeks: not called");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
