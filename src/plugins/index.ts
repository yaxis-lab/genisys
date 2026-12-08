import type { ToolSchema } from "@/types";
import * as web from "./web";

export interface Plugin {
  name: string;
  schema: ToolSchema;
}
export const plugins: Plugin[] = [
  {
    name: web.name,
    schema: web.schema,
  },
];
