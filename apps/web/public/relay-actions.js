export function registerActions(actions) {
  actions.register({
    name: "read_comparison",
    description:
      "Read filtered synthetic internships, selected position, personal duration target and evidence. No account information.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute() {
      const data = document.getElementById("relay-evidence")?.textContent;
      return data ? JSON.parse(data) : { ok: false, reason: "Comparison unavailable" };
    },
  });
}
