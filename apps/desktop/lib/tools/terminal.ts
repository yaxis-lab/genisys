const SILENT_HEADS = new Set([
  "cd",
  "pushd",
  "popd",
  "export",
  "set",
  "unset",
  "source",
  ".",
  "true",
  "false",
  ":",
]);

const PIPE_TAIL_HEADS = new Set(["head", "tail", "wc", "sort", "uniq"]);

function basename(value: string) {
  return value.split("/").pop() || value;
}

function splitCompoundCommand(input: string): string[] {
  const segments: string[] = [];
  let buffer = "";
  let quote: '"' | "'" | null = null;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]!;

    if (quote) {
      buffer += character;

      if (character === quote && input[index - 1] !== "\\") {
        quote = null;
      }

      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      buffer += character;
      continue;
    }

    const operator =
      input.startsWith("&&", index) || input.startsWith("||", index)
        ? input.slice(index, index + 2)
        : character === ";" || character === "\n"
          ? character
          : "";

    if (operator) {
      segments.push(buffer);
      buffer = "";
      index += operator.length - 1;
      continue;
    }

    buffer += character;
  }

  segments.push(buffer);

  return segments
    .map((segment) => stripPipeTail(segment.trim()))
    .filter(Boolean);
}

function splitWords(segment: string): string[] {
  const words: string[] = [];
  let buffer = "";
  let quote: '"' | "'" | null = null;

  for (const character of segment) {
    if (quote) {
      buffer += character;

      if (character === quote) {
        quote = null;
      }

      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      buffer += character;
      continue;
    }

    if (/\s/.test(character)) {
      if (buffer) {
        words.push(buffer);
        buffer = "";
      }

      continue;
    }

    buffer += character;
  }

  if (buffer) {
    words.push(buffer);
  }

  return words;
}

function headWord(segment: string) {
  const tokens = splitWords(segment);
  let index = 0;

  while (index < tokens.length && /^[A-Za-z_]\w*=/.test(tokens[index]!)) {
    index += 1;
  }

  return basename(tokens[index] ?? "");
}

function stripPipeTail(segment: string) {
  const words = splitWords(segment);
  const output: string[] = [];

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]!;

    if (word === "|" && PIPE_TAIL_HEADS.has(basename(words[index + 1] ?? ""))) {
      break;
    }

    output.push(word);
  }

  return output.join(" ").trim();
}

function cleanSegment(segment: string) {
  const words = splitWords(segment);
  const output: string[] = [];

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]!;

    if (/^\d*(?:>>?|<)$/.test(word)) {
      index += 1;
      continue;
    }

    if (/^\d*(?:>&|<&)\d+$/.test(word) || /^\d*>&\d+$/.test(word)) {
      continue;
    }

    output.push(word);
  }

  return output.join(" ").trim();
}

function isBoundaryEcho(segment: string) {
  const words = splitWords(segment);

  if (basename(words[0] ?? "") !== "echo") {
    return false;
  }

  const rest = words.slice(1).join(" ");

  return /-{2,}|_exit=|(?:^|\s|=)\$[?{]|PIPESTATUS/.test(rest);
}

export function summarizeCommand(command: string): string {
  const original = command.trim();

  if (!original) {
    return "";
  }

  const segments = splitCompoundCommand(original);

  if (segments.length <= 1) {
    return cleanSegment(segments[0] ?? original) || original;
  }

  const core = segments.map(cleanSegment).filter((segment) => {
    const head = headWord(segment);

    return segment && !SILENT_HEADS.has(head) && !isBoundaryEcho(segment);
  });

  if (core.length === 0) {
    return original;
  }

  if (core.length === 1) {
    return core[0]!;
  }

  return `${core[0]} + ${core.length - 1} ${core.length === 2 ? "command" : "commands"}`;
}

export interface TerminalOptions {
  command: string;
  workdir?: string | null;
}

export function summarizeTerminalCommand(
  options: TerminalOptions,
  status: string = "running",
): string {
  const summary = summarizeCommand(options.command);

  if (!summary) {
    return "";
  }

  return `${status === "running" ? "Running" : "Ran"} ${summary}`;
}
