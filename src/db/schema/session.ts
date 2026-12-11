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
    content: t.text("content", { mode: "json" }).notNull(),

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
