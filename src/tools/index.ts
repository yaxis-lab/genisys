import type { ToolDefinition } from "@/types";
import * as fileSystem from "./file-system";
import * as terminal from "./terminal";
import * as web from "./web";

export const tools: ToolDefinition[] = [
  { icon: "Globe", schema: web.schema },
  { icon: "Terminal", schema: terminal.schema },
  { icon: "FileText", schema: fileSystem.readFileSchema },
  { icon: "FilePenLine", schema: fileSystem.writeFileSchema },
  { icon: "FileDiff", schema: fileSystem.patchSchema },
  { icon: "Search", schema: fileSystem.searchFilesSchema },
];
