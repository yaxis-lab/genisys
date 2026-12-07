import z from "zod";

const envSchema = z.object({
  OPENROUTER_API_KEY: z.string().min(1, "OPENROUTER_API_KEY is required"),
  FIRECRAWL_API_URL: z.url().min(1, "FIRECRAWL_API_URL is required"),
});

export const env = envSchema.parse(process.env);

export type Env = z.infer<typeof envSchema>;
