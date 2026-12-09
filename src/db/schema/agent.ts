import * as t from "drizzle-orm/sqlite-core";
import { randomUUID } from "crypto";

export const conversationTable = t.sqliteTable(
  "conversation_table",
  {
    id: t.text("id").notNull().$defaultFn(() => randomUUID()),
    conversationId: t.text("conversation_id").notNull().unique(),
    role: t.text("role").notNull(),
    content: t.text("content", { mode: "json" }).notNull(),
  },
  (tb) => [t.primaryKey({ columns: [tb.id] })],
);
