import { z } from "zod";

export const providerIdSchema = z.object({
  providerId: z.uuid("providerId must be a UUID"),
});
export type ProviderIdSchema = z.infer<typeof providerIdSchema>;

export const listModelsQuerySchema = z.object({
  search: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  cursor: z.string().min(1).optional(),
});
export type ListModelsQuerySchema = z.infer<typeof listModelsQuerySchema>;
