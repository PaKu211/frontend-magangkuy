import { z } from "zod";
export const health = z.strictObject({ status: z.literal("ok") });
export const healthPath = "/api/v1/health";
