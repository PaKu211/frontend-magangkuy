import { expect, test } from "@playwright/test";

test("Relay publishes only the expected peer metadata to external callers", async ({ request }) => {
  const headers = { Origin: "https://planner.example" };
  for (const [dir, name] of [
    ["planning-12", "planning_12"],
    ["planning-16", "planning_16"],
    ["employer-evidence", "employer_evidence"],
  ]) {
    for (const file of ["agent-manifest.json", `${name}.network.json`]) {
      const response = await request.get(`/relay-peers/${dir}/${file}`, { headers });
      expect(response.headers()["access-control-allow-origin"]).toBe("*");
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toBeTruthy();
    }
  }
  for (const path of [
    "/api/v1/health",
    "/relay-actions.js",
    "/relay-peers/unknown/agent-manifest.json",
  ]) {
    expect(
      (await request.get(path, { headers })).headers()["access-control-allow-origin"],
    ).toBeUndefined();
  }
});

for (const decision of ["local", "allow", "decline"]) {
  test(`Relay browser executes peer with scripted model: ${decision}`, async ({
    page,
    baseURL,
  }) => {
    type ModelCall = {
      model: string;
      messages: { content: unknown }[];
      tools: { function: { name: string } }[];
    };
    const modelCalls: ModelCall[] = [];
    const peerRequests: { url: string; headers: Promise<Record<string, string>> }[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/relay-peers/"))
        peerRequests.push({ url: req.url(), headers: req.allHeaders() });
    });
    await page.addInitScript(() =>
      sessionStorage.setItem("nsweb-byok-key", "local-scripted-test-token"),
    );
    await page.route("**/*", (route) =>
      ["127.0.0.1", "localhost"].includes(new URL(route.request().url()).hostname)
        ? route.continue()
        : route.abort(),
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
          name: body.tools.find((t) => t.function.name !== "website_read_comparison")?.function
            .name,
          arguments: JSON.stringify({
            request:
              "Compare Product Designer, duration 12 weeks, supervision unknown, against my personal 12-week preference.",
          }),
        };
      else
        return route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: `data: ${JSON.stringify({ choices: [{ delta: { content: decision === "decline" ? "Continuing without the peer." : "The personal 12-week planning peer was consulted." }, finish_reason: "stop" }], model: "scripted-local" })}\n\ndata: [DONE]\n\n`,
        });
      const sse = `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: `call-${previous}`, type: "function", function: { name: call.name, arguments: call.arguments } }] }, finish_reason: null }], model: "scripted-local" })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "tool_calls" }], model: "scripted-local" })}\n\ndata: [DONE]\n\n`;
      return route.fulfill({ status: 200, contentType: "text/event-stream", body: sse });
    });
    const caller = new URL("/relay?lang=en", baseURL);
    if (decision !== "local") caller.hostname = "localhost";
    await page.goto(caller.href);
    await expect(page.locator("#relay-evidence")).toBeAttached();
    await expect(page.getByText(/website actions connected/)).toBeAttached();
    await page.locator("#ns-input").fill("Compare this internship to my 12-week plan.");
    await page.locator("#ns-send").press("Enter");
    if (decision !== "local") {
      const consent = page.locator(`[data-d="${decision}"]`);
      await expect(consent).toBeVisible();
      expect(peerRequests).toHaveLength(0);
      await consent.press("Enter");
      if (decision === "decline") {
        await expect
          .poll(() =>
            modelCalls.some((x) => JSON.stringify(x.messages).includes("declined to contact")),
          )
          .toBe(true);
        await expect(page.getByText("Continuing without the peer.", { exact: true })).toBeVisible();
        expect(peerRequests).toHaveLength(0);
        await expect(page.locator(".relayRun")).toContainText("12 weeks: not called");
        return;
      }
    }
    await expect(
      page.getByText("The personal 12-week planning peer was consulted.", { exact: true }).first(),
    ).toBeVisible({ timeout: 15000 });
    expect(peerRequests.some((x) => x.url.includes("/relay-peers/planning-12/"))).toBe(true);
    expect(peerRequests.map((x) => x.url)).toEqual(
      expect.arrayContaining([
        `${baseURL}/relay-peers/planning-12/agent-manifest.json`,
        `${baseURL}/relay-peers/planning-12/planning_12.network.json`,
      ]),
    );
    for (const request of peerRequests) {
      const headers = await request.headers;
      expect(headers.authorization).toBeUndefined();
      expect(headers.cookie).toBeUndefined();
      if (decision === "allow") expect(headers.origin).toBe(caller.origin);
    }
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
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
