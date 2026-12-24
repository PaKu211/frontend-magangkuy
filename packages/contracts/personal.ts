import { sourceUrl, stages } from "@mk/contracts/tracker";
import { z } from "zod";

export const identifier = z.uuid();
// Read projections used by the student workspace; unknown transport fields are discarded.
export const workspaceApplicationPage = z.object({
  items: z.array(
    z.object({
      id: identifier,
      title: z.string(),
      company: z.string(),
      status: z.enum([
        "preparing",
        "submitted",
        "screening",
        "test",
        "interview",
        "offered",
        "accepted",
        "declined",
        "rejected",
        "withdrawn",
      ]),
    }),
  ),
  nextCursor: identifier.nullable(),
});
export const workspaceDocumentList = z.object({
  items: z.array(
    z.object({
      id: identifier,
      kind: z.enum(["cv", "portfolio", "transcript", "letter"]),
      state: z.enum(["quarantine", "ready", "blocked", "purged"]),
    }),
  ),
});
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((v) => !v.includes("\0"));
const instant = z.iso.datetime({ offset: true }).refine((v) => Number.isFinite(Date.parse(v)));
const past = instant.refine((v) => Date.parse(v) <= Date.now());
export const externalInput = z
  .strictObject({
    title: text(140),
    company: text(140),
    status: z.enum(["preparing", "submitted"]),
    submittedAt: past.nullish(),
    closesAt: instant.nullish(),
    sourceZone: z.literal("Asia/Jakarta").default("Asia/Jakarta"),
    precision: z.enum(["date", "instant"]).default("instant"),
    sourceUrl: text(2048)
      .refine((v) => !!sourceUrl(v))
      .transform((v) => new URL(v).href)
      .nullish(),
    confirmDuplicate: z.boolean().default(false),
  })
  .refine((v) => (v.status === "submitted") === !!v.submittedAt)
  .refine(
    (v) =>
      v.precision !== "date" ||
      (!!v.closesAt &&
        Number.isFinite(Date.parse(v.closesAt)) &&
        new Date(Date.parse(v.closesAt) + 25200000).toISOString().endsWith("T00:00:00.000Z")),
  );
export const archiveInput = z.strictObject({ archived: z.boolean() });
export const noteInput = z.strictObject({ body: text(4000) });
const stage = z.enum(Object.keys(stages) as [string, ...string[]]);
export const eventInput = z.strictObject({ toStatus: stage, occurredAt: past.optional() });
export const paging = z.strictObject({
  cursor: identifier.optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-4][0-9]|50)$/)
    .transform(Number)
    .default(20),
});
export const filters = paging.extend({
  kind: z.enum(["external", "internal"]).optional(),
  status: stage.optional(),
  archived: z.enum(["true", "false"]).optional(),
});
export type PersonalOp =
  | { type: "bookmarks"; page: z.infer<typeof paging> }
  | { type: "save" | "remove" | "detail" | "history"; id: string }
  | { type: "list"; page: z.infer<typeof filters> }
  | { type: "external"; key: string; data: z.infer<typeof externalInput> }
  | { type: "archive"; id: string; version: number; archived: boolean }
  | { type: "stage"; id: string; key: string; version: number; data: z.infer<typeof eventInput> }
  | { type: "note"; id: string; key: string; body: string }
  | { type: "editNote"; id: string; version: number; body: string }
  | { type: "deleteNote"; id: string; version: number };
