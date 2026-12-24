import { profileResponse } from "@mk/contracts";
import { z } from "zod";

export const applicationRole = z.enum(["student", "campus_admin", "company"]);
export const portalAccess = z.strictObject({
  userId: z.uuid(),
  role: applicationRole.nullable(),
  mfa: z.boolean(),
  memberships: profileResponse.shape.data.shape.memberships,
});
export const roleLabels = {
  student: "Siswa / mahasiswa",
  campus_admin: "Admin kampus",
  company: "Perusahaan",
};
const title = z.string().trim().min(1).max(140);
const text = z.string().trim().min(1).max(4000);
const reason = z.string().trim().min(1).max(600);
export const httpsUrl = z
  .string()
  .max(2000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !/\s/.test(value);
    } catch {
      return false;
    }
  });
export const publication = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("announcement"), title, body: text, reason }),
  z.strictObject({
    kind: z.literal("correct"),
    id: z.uuid(),
    version: z.number().int().positive(),
    title,
    body: text,
    reason,
  }),
  z.strictObject({
    kind: z.literal("withdraw"),
    id: z.uuid(),
    version: z.number().int().positive(),
    reason,
  }),
  z.strictObject({ kind: z.literal("company"), name: title, reason }),
  z.strictObject({
    kind: z.literal("listing"),
    title,
    companyId: z.uuid(),
    description: text,
    requirements: text,
    city: title,
    mode: z.enum(["remote", "hybrid", "onsite"]),
    sourceUrl: httpsUrl,
    closesAt: z.iso.datetime(),
    reason,
  }),
]);
export type Publication = z.infer<typeof publication>;
export const publicationReceipt = z.strictObject({
  id: z.uuid(),
  version: z.number().int().positive(),
});
export const publishingContext = z.strictObject({
  userId: z.uuid(),
  role: applicationRole.nullable(),
  mfa: z.boolean(),
  announcements: z
    .array(
      z.strictObject({
        id: z.uuid(),
        campusId: z.uuid(),
        version: z.number().int().positive(),
        title,
        body: text,
      }),
    )
    .optional(),
  campuses: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      companies: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
    }),
  ),
});
export const announcementList = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      campus: z.string(),
      title: z.string(),
      body: z.string(),
      publishedAt: z.iso.datetime(),
    }),
  ),
});
