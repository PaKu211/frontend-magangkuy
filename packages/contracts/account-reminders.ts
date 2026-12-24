import { z } from "zod";

const reminderKind = z.enum(["apply", "test", "interview", "follow"]);
export const reminderInput = z
  .strictObject({
    applicationId: z.uuid().optional(),
    listingId: z.uuid().optional(),
    kind: reminderKind,
    dueAt: z.iso.datetime({ offset: true }),
    zone: z.literal("Asia/Jakarta"),
    channel: z.literal("in_app"),
  })
  .refine((v) => !!v.applicationId !== !!v.listingId && (!v.listingId || v.kind === "apply"));
export const accountInbox = z.object({
  scheduled: z.array(
    z.object({
      id: z.uuid(),
      kind: reminderKind,
      dueAt: z.iso.datetime({ offset: true }),
      target: z.uuid(),
    }),
  ),
  notifications: z.array(
    z.object({
      id: z.uuid(),
      kind: reminderKind,
      createdAt: z.iso.datetime({ offset: true }),
      readAt: z.iso.datetime({ offset: true }).nullable(),
      target: z.uuid(),
    }),
  ),
});
