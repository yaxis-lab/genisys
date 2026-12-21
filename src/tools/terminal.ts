import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import type { ToolResult, ToolSchema } from "@/types";
import { sessionState, type ToolContext } from "./session";

const TIMEOUT_MS = 60_000;
const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;

const DENY_ROOTS = [
  "/etc",
  "/usr",
  "/bin",
  "/sbin",
  "/System",
  "/Library",
  "/private",
  "/var",
  "/dev",
  "/proc",
  "/boot",
  "/Applications",
  "/Volumes",
  "/cores",
  "/opt/homebrew",
];

const PROTECTED_SEGMENTS = new Set([
  ".git",
  ".ssh",
  ".aws",
  ".gnupg",
  ".kube",
  ".runtime",
  "Keychains",
]);

const PROTECTED_FILES = [
  /^\.env(\..*)?$/i,
  /^\.npmrc$/i,
  /^\.netrc$/i,
  /^\.git-credentials$/i,
  /^\.pgpass$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /\.(pem|key|p12|pfx|jks|keystore)$/i,
  /^credentials(\.json)?$/i,
];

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
    pattern: /\bshred\b|\btruncate\b|\bmkfs(\.|\s|$)/,
    reason: "Destroying files or filesystems is blocked.",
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
    pattern: /\bchown\b|\bchgrp\b/,
    reason: "Changing ownership is blocked.",
  },
  {
    pattern: /\b(kill|pkill|killall)\b/,
    reason: "Signalling other processes is blocked.",
  },
  {
    pattern: /\b(reboot|shutdown|halt|diskutil|fdisk|mount|umount)\b/,
    reason: "Controlling the machine or its disks is blocked.",
  },
  {
    pattern: /\b(osascript|defaults|launchctl|crontab|nvram|spctl)\b/,
    reason: "Touching system configuration is blocked.",
  },
  {
    pattern: /\bgit\s+(rm|clean)\b|\bgit\s+reset\s+--hard\b|\bgit\s+push\s+(--force|-f)\b/,
    reason: "Destructive git commands are blocked.",
  },
  {
    pattern: /\b(npm|pnpm|yarn|bun)\s+(add|install|i)\s+[^;&|]*(-g|--global)\b/,
    reason: "Installing packages globally is blocked; install inside a project.",
  },
  {
    pattern: /\bpip3?\s+install\b[^;&|]*(--user|--break-system-packages)\b/,
    reason: "Installing Python packages outside a virtualenv is blocked.",
  },
  {
    pattern: /\b(curl|wget)\b[^;&|]*\|\s*(ba|z|k|da)?sh\b/,
    reason: "Piping a download into a shell is blocked.",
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

export const schema: ToolSchema = {
  name: "terminal",
  description:
    "Run shell commands. Refused commands: deleting files, privilege escalation, system directories such as /etc, /usr, /System and /Library, protected paths such as .env, .git, .ssh, .aws and credentials, and global package installs. Long output is truncated.",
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
          "Directory for this command. Defaults to the session working directory.",
      },
    },
    required: ["command"],
    additionalProperties: false,
  },
};

export interface TerminalOptions {
  command: string;
  workdir?: string | null;
}

interface RunResult {
  output: string;
  exitCode: number;
  timedOut: boolean;
  cwd: string | null;
  env: Record<string, string> | null;
}

const DEVICE_FILES = new Set([
  "/dev/null",
  "/dev/stdout",
  "/dev/stderr",
  "/dev/tty",
]);

function deviceFile(abs: string) {
  return DEVICE_FILES.has(abs) || /^\/dev\/fd\/\d+$/.test(abs);
}

function inside(base: string, target: string) {
  return target === base || target.startsWith(base + sep);
}

function denyRoot(abs: string) {
  return DENY_ROOTS.find((root) => inside(root, abs)) ?? null;
}

function protectedPath(abs: string) {
  const parts = abs.split(sep).filter(Boolean);
  const segment = parts.find((part) => PROTECTED_SEGMENTS.has(part));

  if (segment) {
    return `Access to ${segment} is blocked.`;
  }

  if (PROTECTED_FILES.some((pattern) => pattern.test(basename(abs)))) {
    return "Access to secrets and environment files is blocked.";
  }

  return null;
}

export function inspectPath(raw: string, cwd: string) {
  const token = raw.trim().replace(/^["']|["']$/g, "");

  if (token === "" || token === "-" || token.startsWith("-")) {
    return null;
  }

  const assigned = token.includes("=") ? token.slice(token.indexOf("=") + 1) : token;

  const looksLikePath =
    assigned.includes("/") || assigned === ".." || assigned.startsWith("~");
  const protectedName = PROTECTED_FILES.some((pattern) =>
    pattern.test(basename(assigned)),
  );
  const protectedSegment = assigned
    .split("/")
    .some((part) => PROTECTED_SEGMENTS.has(part));

  if (!looksLikePath && !protectedName && !protectedSegment) {
    return null;
  }

  const expanded = assigned.startsWith("~")
    ? join(homedir(), assigned.slice(1))
    : assigned;

  const absolute = resolve(cwd, expanded);

  if (absolute === "/") {
    return "The filesystem root is off limits.";
  }

  if (deviceFile(absolute)) {
    return null;
  }

  const root = denyRoot(absolute);

  if (root) {
    return `System directories (${root}) are off limits.`;
  }

  return protectedPath(absolute);
}

export async function terminal(
  options: TerminalOptions,
  context?: ToolContext | null,
): Promise<ToolResult> {
  const command = (options.command ?? "").trim();
  const state = context ? sessionState(context.sessionId) : null;
  const cwd = options.workdir
    ? resolve(state?.cwd ?? process.cwd(), options.workdir)
    : (state?.cwd ?? process.cwd());

  const blocked = checkCommand(command, cwd);

  if (blocked) {
    return { success: false, data: null, error: blocked };
  }

  const env = { ...process.env, ...(state?.env ?? {}) };
  const result = await run(command, cwd, env, context?.signal);

  if (state) {
    if (result.cwd && !denyRoot(result.cwd) && !protectedPath(result.cwd)) {
      state.cwd = result.cwd;
    }

    if (result.env) {
      const next = { ...state.env };

      for (const [key, value] of Object.entries(result.env)) {
        if (process.env[key] === value) {
          delete next[key];
        } else {
          next[key] = value;
        }
      }

      state.env = next;
    }
  }

  const { content, truncated, totalLines } = truncate(result.output);
  const keptLines = content === "" ? 0 : content.split("\n").length;
  const footer = truncated
    ? `[output truncated: kept ${keptLines} of ${totalLines} lines]`
    : null;
  const moved = state && state.cwd !== cwd ? `[cwd: ${state.cwd}]` : null;

  const data = [`$ ${command}`, content, footer, moved, `exit code ${result.exitCode}`]
    .filter((part): part is string => Boolean(part) && part !== "")
    .join("\n");

  return {
    success: result.exitCode === 0 && !result.timedOut,
    data,
    error: result.timedOut
      ? `The command timed out after ${TIMEOUT_MS / 1000} seconds.`
      : result.exitCode === 0
        ? null
        : `The command exited with code ${result.exitCode}.`,
  };
}

export function checkCommand(command: string, cwd = process.cwd()) {
  if (command.length === 0) {
    return "The command is empty.";
  }

  for (const rule of BLOCKED) {
    if (rule.pattern.test(command)) {
      return rule.reason;
    }
  }

  for (const match of command.matchAll(/(?:>>?|&>|<)\s*([^\s;&|)]+)/g)) {
    const problem = inspectPath(match[1] ?? "", cwd);

    if (problem) {
      return problem;
    }
  }

  for (const token of tokenize(command)) {
    const problem = inspectPath(token, cwd);

    if (problem) {
      return problem;
    }
  }

  return null;
}

function tokenize(command: string) {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;
  let quoted = false;

  for (const character of command) {
    if (quote) {
      if (character === quote) {
        quote = null;
      } else if (character === " " || character === "\t") {
        current += character;
      } else {
        current += character;
      }

      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      quoted = true;
      continue;
    }

    if (character === " " || character === "\t" || character === "\n") {
      if (quoted || current.length > 0) {
        tokens.push(current);
        current = "";
        quoted = false;
      }

      continue;
    }

    if (character === ";" || character === "|" || character === "&" || character === "(" || character === ")") {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }

      continue;
    }

    current += character;
  }

  if (quoted || current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

function shellQuote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

async function run(
  command: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<RunResult> {
  const stateDir = await mkdtemp(join(tmpdir(), "yaxis-shell-"));
  const pwdFile = join(stateDir, "cwd");
  const envFile = join(stateDir, "env");

  const script = [
    `cd ${shellQuote(cwd)} || exit 97`,
    command,
    "__status=$?",
    `pwd > ${shellQuote(pwdFile)} 2>/dev/null`,
    `env -0 > ${shellQuote(envFile)} 2>/dev/null`,
    "exit $__status",
  ].join("\n");

  const result = await spawnShell(script, cwd, env, signal);

  let nextCwd: string | null = null;
  let nextEnv: Record<string, string> | null = null;

  try {
    const value = (await readFile(pwdFile, "utf8")).trim();

    if (value !== "") {
      nextCwd = value;
    }
  } catch {}

  try {
    const raw = await readFile(envFile, "utf8");
    const parsed: Record<string, string> = {};

    for (const entry of raw.split("\0")) {
      const index = entry.indexOf("=");

      if (index > 0) {
        parsed[entry.slice(0, index)] = entry.slice(index + 1);
      }
    }

    nextEnv = parsed;
  } catch {}

  await rm(stateDir, { recursive: true, force: true });

  return { ...result, cwd: nextCwd, env: nextEnv };
}

function spawnShell(
  script: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
) {
  return new Promise<Omit<RunResult, "cwd" | "env">>((done) => {
    const child = spawn("/bin/bash", ["-c", script], {
      cwd,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env,
    });

    let output = "";
    let timedOut = false;
    let stopped = false;

    const onAbort = () => {
      stopped = true;
      killTree(child.pid);
    };

    signal?.addEventListener("abort", onAbort, { once: true });

    const collect = (chunk: Buffer) => {
      if (output.length < MAX_BYTES * 2) {
        output += chunk.toString();
      }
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

    child.on("close", (code, exitSignal) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);

      done({
        output: stopped ? `${output}\n[stopped by the user]` : output,
        exitCode: code ?? (exitSignal ? 137 : -1),
        timedOut,
      });
    });
  });
}

function killTree(pid?: number) {
  if (!pid) {
    return;
  }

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
