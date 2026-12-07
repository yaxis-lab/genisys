import * as web from "./web";

export interface Plugin {
  name: string;
  schema: Record<string, unknown>;
}
export const plugins: Plugin[] = [
  {
    name: web.name,
    schema: web.schema,
  },
];
