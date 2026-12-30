import { z } from "zod";

export const usageQuerySchema = z.object({
  period: z.enum(["daily", "monthly"]).default("daily"),
  startDate: z.iso.date({ error: "startDate must be YYYY-MM-DD" }).optional(),
  endDate: z.iso.date({ error: "endDate must be YYYY-MM-DD" }).optional(),
});

export type UsageQuerySchema = z.infer<typeof usageQuerySchema>;
