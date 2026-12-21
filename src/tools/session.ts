import { homedir } from "node:os";

export interface ToolContext {
  sessionId: string;
  signal?: AbortSignal;
}

export interface SessionState {
  cwd: string;
  env: Record<string, string>;
}

const sessions = new Map<string, SessionState>();

export function sessionState(sessionId: string) {
  const existing = sessions.get(sessionId);

  if (existing) {
    return existing;
  }

  const state: SessionState = { cwd: homedir(), env: {} };
  sessions.set(sessionId, state);

  return state;
}

export function sessionCwd(context?: ToolContext | null) {
  return context ? sessionState(context.sessionId).cwd : process.cwd();
}

export function resetSession(sessionId: string) {
  sessions.delete(sessionId);
}
