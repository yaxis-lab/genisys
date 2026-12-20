import {
  summarizePatchFile,
  summarizeReadFile,
  summarizeSearchFiles,
  summarizeWriteFile,
} from "./file-system";
import { summarizeTerminalCommand } from "./terminal";
import { summarizeScrape } from "./web";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseToolArgs(toolArgs: unknown): Record<string, unknown> | null {
  if (isRecord(toolArgs)) {
    return toolArgs;
  }
  if (typeof toolArgs !== "string") {
    return null;
  }
  const trimmed = toolArgs.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function defaultPreview(toolArgs: string) {
  return toolArgs.replace(/\s+/g, " ").slice(0, 48);
}

export function toolPreview(
  toolName: string,
  toolArgs: string,
  status: string = "running",
): string {
  const args = parseToolArgs(toolArgs);

  if (!args) {
    return defaultPreview(toolArgs);
  }

  switch (toolName) {
    case "terminal": {
      const command = args.command;
      if (typeof command !== "string" || !command.trim()) {
        return defaultPreview(toolArgs);
      }
      const workdir =
        typeof args.workdir === "string" && args.workdir !== ""
          ? args.workdir
          : null;
      return summarizeTerminalCommand({ command, workdir }, status);
    }

    case "read_file": {
      const path = args.path;

      if (typeof path !== "string" || !path.trim()) {
        return defaultPreview(toolArgs);
      }

      const offset =
        typeof args.offset === "number" && Number.isInteger(args.offset)
          ? args.offset
          : undefined;
      const limit =
        typeof args.limit === "number" && Number.isInteger(args.limit)
          ? args.limit
          : undefined;
      const max_bytes =
        typeof args.max_bytes === "number" && Number.isInteger(args.max_bytes)
          ? args.max_bytes
          : undefined;

      return summarizeReadFile({ path, offset, limit, max_bytes }, status);
    }

    case "write_file": {
      const path = args.path;
      const content = args.content;

      if (typeof path !== "string" || !path.trim()) {
        return defaultPreview(toolArgs);
      }

      if (typeof content !== "string") {
        return defaultPreview(toolArgs);
      }

      const mode: "overwrite" | "append" =
        args.mode === "append" ? "append" : "overwrite";

      return summarizeWriteFile({ path, content, mode }, status);
    }

    case "patch_file": {
      const path = args.path;
      const old_string = args.old_string;
      const new_string = args.new_string;

      if (typeof path !== "string" || !path.trim()) {
        return defaultPreview(toolArgs);
      }

      if (typeof old_string !== "string" || typeof new_string !== "string") {
        return defaultPreview(toolArgs);
      }

      const replace_all = args.replace_all === true;

      return summarizePatchFile(
        { path, old_string, new_string, replace_all },
        status,
      );
    }

    case "search_files": {
      const glob = typeof args.glob === "string" ? args.glob : undefined;
      const query = typeof args.query === "string" ? args.query : undefined;

      return summarizeSearchFiles({ glob, query }, status);
    }

    case "scrape": {
      const url = args.url;

      if (typeof url !== "string" || !url.trim()) {
        return defaultPreview(toolArgs);
      }

      return summarizeScrape({ url: url.trim() }, status);
    }

    default:
      return defaultPreview(toolArgs);
  }
}