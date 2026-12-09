import z from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  // providers
  OPENROUTER_API_KEY: z.string().min(1, "OPENROUTER_API_KEY is required"),
  // tools
  MAX_TOOL_CALLS: z.coerce.number().int().positive(),
  MAX_PARALLEL_TOOL_CALLS: z.coerce.number().int().positive(),
  // firecrawl
  FIRECRAWL_API_URL: z.url().min(1, "FIRECRAWL_API_URL is required"),
});

export const env = envSchema.parse(process.env);

export type Env = z.infer<typeof envSchema>;
