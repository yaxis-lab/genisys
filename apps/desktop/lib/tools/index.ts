import type { Content } from "@/types";
import { asText, unwrap } from "@/utils/content";
import {
  FileDiffIcon,
  FilePenLineIcon,
  FileTextIcon,
  GlobeIcon,
  SearchIcon,
  TerminalIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

type ToolIconEntry = {
  tool: string;
  icon: string;
  Icon: LucideIcon;
};

const toolIcons: ToolIconEntry[] = [
  { tool: "scrape", icon: "Globe", Icon: GlobeIcon },
  { tool: "terminal", icon: "Terminal", Icon: TerminalIcon },
  { tool: "read_file", icon: "FileText", Icon: FileTextIcon },
  { tool: "write_file", icon: "FilePenLine", Icon: FilePenLineIcon },
  { tool: "patch_file", icon: "FileDiff", Icon: FileDiffIcon },
  { tool: "search_files", icon: "Search", Icon: SearchIcon },
];

export function getToolIcon(
  icon?: string | null,
  name?: string | null,
): LucideIcon {
  if (icon) {
    const match = toolIcons.find((entry) => entry.icon === icon);

    if (match) {
      return match.Icon;
    }
  }

  if (name) {
    const match = toolIcons.find((entry) => entry.tool === name);

    if (match) {
      return match.Icon;
    }
  }

  return WrenchIcon;
}

export function toolResultText(name: string | null, content: Content) {
  if (content.error) {
    return content.error;
  }

  const payload = unwrap(content.data);

  if (typeof payload === "string") {
    return payload;
  }

  if (!payload || typeof payload !== "object") {
    return asText(payload);
  }

  const data = payload as Record<string, unknown>;

  switch (name) {
    case "read_file":
      if (typeof data.content === "string") {
        return data.clipped_line
          ? `${data.content}\n[line clipped]`
          : data.content;
      }
      break;
    case "write_file":
      if (typeof data.path === "string") {
        return data.created
          ? `${data.path} (created)`
          : data.changed === false
            ? `${data.path} (unchanged)`
            : `${data.path} (updated)`;
      }
      break;
    case "patch_file":
      if (typeof data.path === "string") {
        const count =
          typeof data.replacements === "number" ? data.replacements : 1;

        return `${data.path} (${count} replacement${count === 1 ? "" : "s"})`;
      }
      break;
    case "search_files": {
      if (Array.isArray(data.matches)) {
        return data.matches
          .map((match) => {
            const item = match as {
              path?: string;
              line?: number;
              text?: string;
            };

            return `${item.path ?? ""}:${item.line ?? 0}: ${item.text ?? ""}`;
          })
          .join("\n");
      }

      if (Array.isArray(data.files)) {
        return data.files.join("\n");
      }
      break;
    }
  }

  return asText(payload);
}
