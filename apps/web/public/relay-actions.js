export function registerActions(actions) {
  actions.register({
    name: "read_comparison",
    description:
      "Read filtered positions, selection and personal duration evidence from the page. No account data.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute() {
      try {
        const raw = document.getElementById("relay-evidence")?.textContent;
        if (!raw)
          return {
            ok: false,
            available: false,
            reason: "Relay evidence is unavailable; use the visible page for a manual comparison.",
          };
        const value = JSON.parse(raw);
        if (!value || value.selected == null || !Array.isArray(value.paidOptions))
          return {
            ok: false,
            available: false,
            reason:
              "Relay evidence has an unexpected shape; use the visible page for a manual comparison.",
          };
        return { ok: true, available: true, ...value };
      } catch {
        return {
          ok: false,
          available: false,
          reason: "Relay evidence could not be read; use the visible page for a manual comparison.",
        };
      }
    },
  });
}
