import { spawn } from "child_process";
import { basename, resolve, sep } from "path";
import type { ToolResult, ToolSchema } from "@/types";

const ROOT = resolve(process.cwd());
const TIMEOUT_MS = 60_000;
const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;

const READ_ONLY_GIT = new Set([
  "status",
  "diff",
  "log",
  "show",
  "branch",
  "rev-parse",
  "ls-files",
  "blame",
  "describe",
  "remote",
  "config",
  "shortlog",
  "tag",
  "reflog",
  "grep",
  "show-ref",
  "for-each-ref",
  "cat-file",
  "merge-base",
  "diff-tree",
  "diff-files",
  "whatchanged",
]);

const BUNX_BINARIES = new Set([
  "tsc",
  "vite",
  "eslint",
  "prettier",
  "drizzle-kit",
  "shadcn",
  "tailwindcss",
  "vitest",
  "jest",
]);

const BLOCKED: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /(^|[\s;&|()])rm(\s|$)/,
    reason: "Deleting files (rm) is blocked.",
  },
  {
    pattern: /(^|[\s;&|()])rmdir(\s|$)/,
    reason: "Deleting directories (rmdir) is blocked.",
  },
  {
    pattern: /\bunlink\b/,
    reason: "Deleting files (unlink) is blocked.",
  },
  {
    pattern: /\bshred\b/,
    reason: "Destroying files (shred) is blocked.",
  },
  {
    pattern: /\btruncate\b/,
    reason: "Truncating files is blocked.",
  },
  {
    pattern: /\bmkfs(\.|\s|$)/,
    reason: "Formatting a filesystem is blocked.",
  },
  {
    pattern: /(^|[\s;&|()])dd(\s|$)/,
    reason: "Writing raw blocks (dd) is blocked.",
  },
  {
    pattern: /\b(sudo|doas)\b/,
    reason: "Running as another user is blocked.",
  },
  {
    pattern: /(^|[\s;&|()])su(\s|$)/,
    reason: "Switching users is blocked.",
  },
  {
    pattern: /\bchmod\b|\bchown\b|\bchgrp\b/,
    reason: "Changing permissions or ownership is blocked.",
  },
  {
    pattern: /\b(kill|pkill|killall)\b/,
    reason: "Signalling other processes is blocked.",
  },
  {
    pattern: /\b(reboot|shutdown|halt)\b/,
    reason: "Controlling the machine state is blocked.",
  },
  {
    pattern: /\bgit\s+(rm|clean|reset|checkout|restore|switch|stash|rebase|merge|push|pull)\b/,
    reason: "Destructive git commands are blocked.",
  },
  {
    pattern: /\b(npm|pnpm|yarn)\s+(publish|unpublish|login)\b/,
    reason: "Publishing packages is blocked.",
  },
  {
    pattern: /\b(curl|wget)\b[^;&|]*\|\s*(ba|z|k|da)?sh\b/,
    reason: "Piping a download into a shell is blocked.",
  },
  {
    pattern: /\b(osascript|defaults|launchctl|crontab|diskutil|fdisk|mount|umount)\b/,
    reason: "Touching system configuration is blocked.",
  },
  {
    pattern: /:\s*\(\s*\)\s*\{/,
    reason: "Fork bombs are blocked.",
  },
  {
    pattern: /\bhistory\s+-c\b/,
    reason: "Clearing shell history is blocked.",
  },
];

const ALLOWED = new Set([
  "ls",
  "pwd",
  "cat",
  "head",
  "tail",
  "wc",
  "file",
  "stat",
  "du",
  "df",
  "tree",
  "find",
  "grep",
  "egrep",
  "fgrep",
  "rg",
  "sed",
  "awk",
  "jq",
  "sort",
  "uniq",
  "cut",
  "tr",
  "nl",
  "column",
  "diff",
  "cmp",
  "basename",
  "dirname",
  "realpath",
  "echo",
  "printf",
  "date",
  "uname",
  "whoami",
  "which",
  "type",
  "sleep",
  "true",
  "false",
  "test",
  "git",
  "bun",
  "bunx",
  "npx",
  "tsc",
  "node",
  "python3",
]);

type Validator = (args: string[]) => string | null;

const VALIDATORS: Record<string, Validator> = {
  git: validateGit,
  bun: validateBun,
  bunx: validateBunx,
  npx: validateBunx,
  find: validateFind,
  sed: validateSed,
  awk: validateAwk,
  node: validateVersionOnly,
  python3: validateVersionOnly,
};

export const schema: ToolSchema = {
  name: "terminal",
  description:
    "Run one shell command inside the project directory. Only read-only inspection commands, read-only git commands and project scripts (bun run, bun test, tsc) are allowed. Deleting, moving or formatting anything is refused.",
  parameters: {
    type: "object",
    properties: {
      command: {
        type: "string",
        description: "Shell command to execute.",
      },
      workdir: {
        type: "string",
        description:
          "Directory to run the command in, relative to the project root.",
      },
    },
    required: ["command"],
  },
};

export interface TerminalOptions {
  command: string;
  workdir?: string | null;
}

export async function terminal(options: TerminalOptions): Promise<ToolResult> {
  const command = (options.command ?? "").trim();

  const blocked = checkCommand(command);
  if (blocked) {
    return { success: false, data: null, error: blocked };
  }

  const cwd = resolveWorkdir(options.workdir);
  if (cwd === null) {
    return {
      success: false,
      data: null,
      error: "The working directory must stay inside the project.",
    };
  }

  const { output, exitCode, timedOut } = await run(command, cwd);
  const { content, truncated, totalLines } = truncate(output);
  const keptLines = content.length === 0 ? 0 : content.split("\n").length;
  const footer = truncated
    ? `[output truncated: kept ${keptLines} of ${totalLines} lines]`
    : null;

  const data = [`$ ${command}`, content, footer, `exit code ${exitCode}`]
    .filter((part): part is string => Boolean(part) && part !== "")
    .join("\n");

  return {
    success: exitCode === 0 && !timedOut,
    data,
    error: timedOut
      ? `The command timed out after ${TIMEOUT_MS / 1000} seconds.`
      : exitCode === 0
        ? null
        : `The command exited with code ${exitCode}.`,
  };
}

export function checkCommand(command: string): string | null {
  if (command.length === 0) return "The command is empty.";
  if (command.includes("$(") || command.includes("`")) {
    return "Command substitution is not allowed.";
  }
  if (command.includes("<<")) return "Heredocs are not allowed.";

  const redirect = checkRedirects(command);
  if (redirect) return redirect;

  for (const rule of BLOCKED) {
    if (rule.pattern.test(command)) return rule.reason;
  }

  const segments = splitSegments(command);
  if (segments.length === 0) return "The command is empty.";

  for (const segment of segments) {
    const tokens = tokenize(segment);
    if (tokens.length === 0) continue;

    const head = basename(tokens[0]!);

    if (!ALLOWED.has(head)) {
      return `The command "${head}" is not allowed.`;
    }

    const problem = VALIDATORS[head]?.(tokens.slice(1));
    if (problem) return problem;
  }

  return null;
}

function checkRedirects(command: string): string | null {
  for (const match of command.matchAll(/(?:\d?>>?|&>)\s*([^\s;&|]+)/g)) {
    const target = match[1]!;
    if (target.startsWith("&") || target === "/dev/null") continue;

    const absolute = resolve(ROOT, target);
    if (absolute !== ROOT && !absolute.startsWith(ROOT + sep)) {
      return "Redirecting output outside the project is not allowed.";
    }
  }

  return null;
}

function splitSegments(command: string) {
  const segments: string[] = [];
  let current = "";
  let quote: string | null = null;

  for (let index = 0; index < command.length; index += 1) {
    const character = command[index]!;

    if (quote) {
      current += character;
      if (character === quote) quote = null;
      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      current += character;
      continue;
    }

    if (character === ";" || character === "\n") {
      segments.push(current);
      current = "";
      continue;
    }

    if (
      (character === "&" || character === "|") &&
      command[index + 1] === character
    ) {
      segments.push(current);
      current = "";
      index += 1;
      continue;
    }

    if (character === "|") {
      segments.push(current);
      current = "";
      continue;
    }

    current += character;
  }

  segments.push(current);

  return segments.map((segment) => segment.trim()).filter(Boolean);
}

function tokenize(segment: string) {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;
  let quoted = false;

  for (const character of segment) {
    if (quote) {
      if (character === quote) quote = null;
      else current += character;
      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      quoted = true;
      continue;
    }

    if (character === " " || character === "\t") {
      if (quoted || current.length > 0) {
        tokens.push(current);
        current = "";
        quoted = false;
      }
      continue;
    }

    current += character;
  }

  if (quoted || current.length > 0) tokens.push(current);

  return tokens;
}

function validateGit(args: string[]): string | null {
  const subcommand = args[0];

  if (!subcommand || subcommand === "--version") return null;

  if (!READ_ONLY_GIT.has(subcommand)) {
    return `git ${subcommand} is not allowed; only read-only git commands run.`;
  }

  if (
    subcommand === "branch" &&
    args.some((arg) => /^(-[dDmMcC]|--delete|--move|--set-upstream)/.test(arg))
  ) {
    return "Changing branches is not allowed.";
  }

  if (
    subcommand === "config" &&
    !args
      .slice(1)
      .some((arg) => /^(--get|--get-all|--list|--get-regexp|-l)$/.test(arg))
  ) {
    return "git config is read-only here; pass --get or --list.";
  }

  if (subcommand === "remote" && args.length > 1 && !args.includes("-v")) {
    return "git remote is read-only here; use git remote -v.";
  }

  if (subcommand === "tag" && args.length > 1 && !args.includes("-l")) {
    return "Changing tags is not allowed.";
  }

  return null;
}

function validateBun(args: string[]): string | null {
  const subcommand = args[0];

  if (!subcommand || subcommand === "--version" || subcommand === "-v") {
    return null;
  }

  if (!["run", "test", "build"].includes(subcommand)) {
    return `bun ${subcommand} is not allowed.`;
  }

  if (args[1] === "dev" || args[1] === "start") {
    return "Long running dev servers are not allowed.";
  }

  return null;
}

function validateBunx(args: string[]): string | null {
  const binary = args[0];

  if (!binary || binary === "--version") return null;

  if (!BUNX_BINARIES.has(binary)) {
    return `Running ${binary} is not allowed.`;
  }

  return null;
}

function validateFind(args: string[]): string | null {
  const writes = args.some((arg) =>
    /^(-delete|-exec|-execdir|-ok|-okdir|-fprint|-fprintf|-fls)$/.test(arg),
  );

  return writes
    ? "find is read-only here; -delete and -exec are blocked."
    : null;
}

function validateSed(args: string[]): string | null {
  const inPlace = args.some((arg) => /^(-i|--in-place)/.test(arg));

  return inPlace ? "sed -i is blocked; editing files is not allowed." : null;
}

function validateAwk(args: string[]): string | null {
  const code = args.join(" ");

  if (
    code.includes("system(") ||
    code.includes("| getline") ||
    code.includes("print >")
  ) {
    return "awk cannot run commands or write files here.";
  }

  return null;
}

function validateVersionOnly(args: string[]): string | null {
  const version = args.some((arg) => arg === "--version" || arg === "-v");

  return version ? null : "Only --version is allowed for this command.";
}

function resolveWorkdir(workdir?: string | null) {
  const target = resolve(ROOT, workdir ?? ".");
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;

  return target;
}

function run(command: string, cwd: string) {
  return new Promise<{
    output: string;
    exitCode: number;
    timedOut: boolean;
  }>((done) => {
    const child = spawn("/bin/bash", ["-lc", command], {
      cwd,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });

    let output = "";
    let timedOut = false;

    const collect = (chunk: Buffer) => {
      if (output.length < MAX_BYTES * 2) output += chunk.toString();
    };

    child.stdout.on("data", collect);
    child.stderr.on("data", collect);

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child.pid);
    }, TIMEOUT_MS);

    child.on("error", (error) => {
      clearTimeout(timer);
      done({ output: String(error.message), exitCode: -1, timedOut: false });
    });

    child.on("close", (code, signal) => {
      clearTimeout(timer);
      done({
        output,
        exitCode: code ?? (signal ? 137 : -1),
        timedOut,
      });
    });
  });
}

function killTree(pid?: number) {
  if (!pid) return;

  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
}

function truncate(output: string) {
  const lines = output.split("\n");
  const totalLines = lines.length;

  let content = "";
  let truncated = lines.length > MAX_LINES;

  for (const line of lines.slice(0, MAX_LINES)) {
    const next = content.length === 0 ? line : `${content}\n${line}`;

    if (Buffer.byteLength(next) > MAX_BYTES) {
      truncated = true;
      break;
    }

    content = next;
  }

  return { content, truncated, totalLines };
}
