import { z } from "zod";

export const privacyInput = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("erase"), confirm: z.literal(true) }),
  z.strictObject({ kind: z.literal("export"), format: z.enum(["csv", "json"]) }),
]);
export type PrivacyInput = z.infer<typeof privacyInput>;
export const privacyReceipt = z.strictObject({
  id: z.uuid(),
  kind: z.enum(["erase", "export"]),
  format: z.enum(["csv", "json"]).nullable(),
  state: z.enum(["pending", "processing", "completed", "cancelled", "rejected"]),
  requestedAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
});
