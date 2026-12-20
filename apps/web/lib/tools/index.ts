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

const icons = new Map<string, LucideIcon>([
  ["Globe", GlobeIcon],
  ["Terminal", TerminalIcon],
  ["FileText", FileTextIcon],
  ["FilePenLine", FilePenLineIcon],
  ["FileDiff", FileDiffIcon],
  ["Search", SearchIcon],
]);

export function getToolIcon(icon: string | null | undefined): LucideIcon {
  if (!icon) {
    return WrenchIcon;
  }

  return icons.get(icon) ?? WrenchIcon;
}