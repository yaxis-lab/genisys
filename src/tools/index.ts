import type { ToolSchema } from "@/types";
import * as fileSystem from "./file-system";
import * as terminal from "./terminal";
import * as web from "./web";

export const tools: ToolSchema[] = [
  web.schema,
  terminal.schema,
  fileSystem.readFileSchema,
  fileSystem.writeFileSchema,
  fileSystem.patchSchema,
  fileSystem.searchFilesSchema,
];
