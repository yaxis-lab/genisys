import * as t from "drizzle-orm/sqlite-core";
import { randomUUID } from "crypto";

export const modelTable = t.sqliteTable(
  "model_table",
  {
    id: t
      .text("id")
      .notNull()
      .$defaultFn(() => randomUUID()),
    name: t.text("name").notNull(),
    modelId: t.text("model_id").notNull(),
    organization: t.text("organization"),
    active: t.integer("active", { mode: "boolean" }).default(true),
  },
  (tb) => [t.primaryKey({ columns: [tb.id] })],
);
