import { z } from "zod";
export const health = z.strictObject({ status: z.literal("ok") });
export const healthPath = "/api/v1/health";
export const profileInput = z.strictObject({
  displayName: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .refine((value) =>
      Array.from(value).every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127),
    ),
  timezone: z
    .string()
    .max(80)
    .refine((zone) => {
      try {
        return (
          (zone === "UTC" || zone.includes("/")) &&
          !!new Intl.DateTimeFormat("id-ID", { timeZone: zone })
        );
      } catch {
        return false;
      }
    }),
});
export const profileResponse = z.strictObject({
  data: profileInput.extend({
    id: z.uuid(),
    memberships: z.array(
      z.strictObject({
        orgId: z.uuid(),
        role: z.enum(["student", "recruiter", "moderator", "campus_admin"]),
      }),
    ),
  }),
  version: z.number().int().positive(),
});
export type ProfileInput = z.infer<typeof profileInput>;
export type ProfileResponse = z.infer<typeof profileResponse>;
