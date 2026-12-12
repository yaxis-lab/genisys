import type { ToolSchema } from "@/types";
import * as terminal from "./terminal";
import * as web from "./web";

export const tools: ToolSchema[] = [web.schema, terminal.schema];
