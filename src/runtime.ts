import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "@/env";

export const HOST = "127.0.0.1";
export const RUNTIME_DIR = ".runtime";
export const RUNTIME_FILE = join(RUNTIME_DIR, "backend.json");
export const READY_SENTINEL = "API_READY port=";

const tokenFromEnv = env.API_TOKEN !== undefined;

export const apiToken = env.API_TOKEN ?? randomBytes(24).toString("hex");
export const apiTokenGenerated = !tokenFromEnv;

export interface RuntimeInfo {
  pid: number;
  host: string;
  port: number;
  url: string;
  token: string;
  startedAt: string;
}

export function tokensMatch(given: string): boolean {
  const provided = Buffer.from(given);
  const expected = Buffer.from(apiToken);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function publishRuntime(port: number): RuntimeInfo {
  const info: RuntimeInfo = {
    pid: process.pid,
    host: HOST,
    port,
    url: `http://${HOST}:${port}`,
    token: apiToken,
    startedAt: new Date().toISOString(),
  };

  mkdirSync(RUNTIME_DIR, { recursive: true });

  const temp = `${RUNTIME_FILE}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(info, null, 2)}\n`, { mode: 0o600 });
  renameSync(temp, RUNTIME_FILE);

  return info;
}

export function clearRuntime(): void {
  try {
    const info = JSON.parse(readFileSync(RUNTIME_FILE, "utf8")) as { pid?: number };

    if (info.pid !== process.pid) return;

    rmSync(RUNTIME_FILE);
  } catch {}
}
