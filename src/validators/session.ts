import { z } from "zod";
import { paginationQuerySchema } from "@/validators/pagination";

export const sessionIdSchema = z.object({
  sessionId: z.uuid({
    error: (issue) =>
      issue.input === undefined
        ? "sessionId is required in the URL path"
        : "sessionId must be a valid UUID",
  }),
});
export type SessionIdSchema = z.infer<typeof sessionIdSchema>;

export const conversationBodySchema = z.object({
  sessionId: z.uuid({ error: "session id must be a valid uuid" }),
  prompt: z
    .string({ error: "prompt must be text" })
    .trim()
    .min(1, { error: "prompt cannot be empty" })
    .max(12000, { error: "prompt must be at most 12000 characters" }),
  modelId: z.string({ error: "Model id is required" }).optional(),
  modelName: z.string({ error: "Model name is required" }).optional(),
  thinkingMode: z.coerce
    .boolean({ error: "Thinking mode is required" })
    .optional()
    .default(false),
  reasoningLevel: z
    .string({ error: "Provide valid reasoning effort." })
    .optional(),
});
export type ConversationBodySchema = z.infer<typeof conversationBodySchema>;

export const listSessionConversationSchema = paginationQuerySchema();
export type ListSessionConversationSchema = z.infer<
  typeof listSessionConversationSchema
>;

export const listSessionsSchema = paginationQuerySchema();
export type ListSessionsSchema = z.infer<typeof listSessionsSchema>;
