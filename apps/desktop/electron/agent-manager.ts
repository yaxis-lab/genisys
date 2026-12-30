import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SUPPORT_DIR = join(homedir(), "Library/Application Support/Keppler");
const AGENT_ROOT = join(SUPPORT_DIR, "agent");
const CURRENT = join(AGENT_ROOT, "current");
const DATA = join(CURRENT, "data");
const RUNTIME_FILE = join(DATA, ".runtime/backend.json");
const ENV_FILE = join(AGENT_ROOT, ".env");
const READY = /API_READY port=(\d+)/;

export interface AgentRuntime {
  apiBaseUrl: string;
  apiToken: string;
  pid: number;
}

export interface ManagedAgent {
  runtime: AgentRuntime;
  child: ChildProcess | null;
}

export function agentPaths() {
  return {
    supportDir: SUPPORT_DIR,
    agentRoot: AGENT_ROOT,
    current: CURRENT,
    data: DATA,
    runtimeFile: RUNTIME_FILE,
    binary: join(CURRENT, "keppler-agent"),
  };
}

function loadEnv(file: string): NodeJS.ProcessEnv {
  if (!existsSync(file)) {
    return {};
  }

  const values: NodeJS.ProcessEnv = {};

  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);

    if (!match || match[1] === undefined || match[2] === undefined) {
      continue;
    }

    values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }

  return values;
}

export function readRuntime(): AgentRuntime | null {
  try {
    const parsed = JSON.parse(readFileSync(RUNTIME_FILE, "utf8")) as Partial<AgentRuntime>;

    if (
      typeof parsed.apiBaseUrl !== "string" ||
      typeof parsed.apiToken !== "string" ||
      typeof parsed.pid !== "number"
    ) {
      return null;
    }

    return {
      apiBaseUrl: parsed.apiBaseUrl,
      apiToken: parsed.apiToken,
      pid: parsed.pid,
    };
  } catch {
    return null;
  }
}

export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function healthy(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(2_000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

async function stopProcess(pid: number): Promise<void> {
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return;
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));

    if (!isAlive(pid)) {
      return;
    }
  }

  try {
    process.kill(pid, "SIGKILL");
  } catch {
    return;
  }
}

function agentBinary(): string {
  return existsSync(join(CURRENT, "keppler-agent"))
    ? join(CURRENT, "keppler-agent")
    : join(CURRENT, "keppler-api");
}

async function spawnAgent(token: string): Promise<{ child: ChildProcess; apiBaseUrl: string }> {
  const binary = agentBinary();

  if (!existsSync(binary)) {
    throw new Error(
      "Keppler agent is not installed. Run the Keppler macOS setup installer.",
    );
  }

  mkdirSync(DATA, { recursive: true });

  const env: NodeJS.ProcessEnv = {
    ...loadEnv(ENV_FILE),
    ...process.env,
    PORT: "0",
    API_TOKEN: token,
    DB_FILE_NAME: "keppler.sqlite",
    MIGRATIONS_DIR: join(CURRENT, "migrations"),
  };

  delete env.RENDERER_DIR;

  const child = spawn(binary, [], {
    cwd: DATA,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let apiBaseUrl = "";
  let stderr = "";
  let settled = false;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      settled = true;
      child.kill("SIGKILL");
      reject(new Error("The local agent did not start within 30 seconds."));
    }, 30_000);

    child.stdout?.on("data", (chunk: Buffer) => {
      const output = chunk.toString();
      const match = output.match(READY);

      if (match?.[1] !== undefined && apiBaseUrl === "") {
        apiBaseUrl = `http://127.0.0.1:${match[1]}`;
        settled = true;
        clearTimeout(timer);
        resolve({ child, apiBaseUrl });
      }
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.on("exit", (code) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      reject(new Error(stderr.trim() || `The local agent exited with code ${code}.`));
    });
  });
}

export async function ensureAgent(): Promise<ManagedAgent> {
  const existing = readRuntime();

  if (existing && isAlive(existing.pid) && (await healthy(existing.apiBaseUrl))) {
    return { runtime: existing, child: null };
  }

  if (existing) {
    if (isAlive(existing.pid)) {
      await stopProcess(existing.pid);
    }

    rmSync(RUNTIME_FILE, { force: true });
  }

  const token = randomBytes(24).toString("hex");
  const { child, apiBaseUrl } = await spawnAgent(token);
  const runtime = readRuntime() ?? {
    apiBaseUrl,
    apiToken: token,
    pid: child.pid ?? 0,
  };

  return { runtime, child };
}

export function stopAgent(agent: ManagedAgent): void {
  if (agent.child && !agent.child.killed) {
    agent.child.kill("SIGTERM");
  }
}