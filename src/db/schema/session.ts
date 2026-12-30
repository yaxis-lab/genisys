import * as t from "drizzle-orm/sqlite-core";
import { randomUUID } from "crypto";

export const sessionTable = t.sqliteTable(
  "session_table",
  {
    id: t
      .text("id")
      .notNull()
      .$defaultFn(() => randomUUID()),
    name: t.text("name").notNull(),
    archived: t
      .integer("archived", { mode: "boolean" })
      .notNull()
      .default(false),
    pinned: t.integer("pinned", { mode: "boolean" }).notNull().default(false),

    createdAt: t
      .integer("created_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date()),
    updatedAt: t
      .integer("updated_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date()),
  },
  (tb) => [t.primaryKey({ columns: [tb.id] })],
);

export type Content = {
  success: boolean;
  data: string | null;
  error: string | null;
};
export const conversationTable = t.sqliteTable(
  "conversation_table",
  {
    id: t
      .text("id")
      .notNull()
      .$defaultFn(() => randomUUID()),
    sessionId: t
      .text("session_id")
      .notNull()
      .references(() => sessionTable.id, {
        onDelete: "no action",
      }),
    conversationId: t.text("conversation_id").notNull().unique(),
    role: t.text("role").notNull(),
    modelId: t.text("model_id"),
    modelName: t.text("model_name"),
    thinkingMode: t.integer("thinking_mode", { mode: "boolean" }),
    reasoningLevel: t.text("reasoning_level"),
    content: t.text("content", { mode: "json" }).notNull().$type<Content>(),
    reasoningContent: t.text("reasoning_content"),
    toolCallId: t.text("tool_call_id"),
    toolIcon: t.text("tool_icon").default("WrenchIcon"),
    toolName: t.text("tool_name"),
    toolArgs: t.text("tool_args"),
    toolStatus: t.text("tool_status"),

    // usage
    promptTokens: t.integer("prompt_tokens", { mode: "number" }),
    completionTokens: t.integer("completion_tokens", { mode: "number" }),
    totalTokens: t.integer("total_tokens", { mode: "number" }),

    createdAt: t
      .integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: t
      .integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (tb) => [t.primaryKey({ columns: [tb.id] })],
);
