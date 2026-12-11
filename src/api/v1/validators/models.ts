import { z } from "zod";
import { paginationQuerySchema } from "@/api/v1/validators/pagination";

export const providerIdSchema = z.object({
  providerId: z.uuid({
    error: (issue) =>
      issue.input === undefined
        ? "providerId is required in the URL path"
        : "providerId must be a valid UUID",
  }),
});
export type ProviderIdSchema = z.infer<typeof providerIdSchema>;

export const listModelsQuerySchema = paginationQuerySchema("name", "id").extend({
  search: z
    .string({ error: "search must be text" })
    .trim()
    .min(1, { error: "search cannot be empty" })
    .max(120, { error: "search must be at most 120 characters" })
    .optional(),
});
export type ListModelsQuerySchema = z.infer<typeof listModelsQuerySchema>;
