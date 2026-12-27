import z from "zod";

const sqliteFileName = z
  .string()
  .trim()
  .min(1, "DB_FILE_NAME is required")
  .max(255, "DB_FILE_NAME must be 255 characters or fewer")
  .regex(
    /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(sqlite)$/i,
    "DB_FILE_NAME must be a plain file name ending in .sqlite",
  );

const envSchema = z.object({
  // server
  PORT: z.coerce.number().int().min(0).max(65535).default(0),
  API_TOKEN: z
    .string()
    .min(16, "API_TOKEN must be at least 16 characters")
    .optional(),
  // Portal
  PORTAL_API_URL: z.url({ error: "PORTAL_API_URL is required." }),
  PORTAL_API_TOKEN: z.string({ error: "PORTAL_API_TOKEN is required." }),
  // DB
  DB_FILE_NAME: sqliteFileName.default("db.sqlite"),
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
