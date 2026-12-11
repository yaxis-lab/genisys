import { apiResponse } from "@/lib/api";

export type StreamStatus = "idle" | "streaming" | "done" | "stopped" | "error";

export type ChatItem =
  | { kind: "user"; id: string; text: string }
  | { kind: "assistant"; id: string; text: string; closed: boolean }
  | {
      kind: "tool";
      id: string;
      name: string;
      args: string;
      status: "running" | "done" | "error";
      result: string | null;
    };

export interface SessionState {
  status: StreamStatus;
  items: ChatItem[];
  error: string | null;
  startedAt: number | null;
}

const EMPTY: SessionState = { status: "idle", items: [], error: null, startedAt: null };

const states = new Map<string, SessionState>();
const listeners = new Map<string, Set<() => void>>();
const controllers = new Map<string, AbortController>();

export function getSessionState(sessionId: string): SessionState {
  return states.get(sessionId) ?? EMPTY;
}

export function subscribeSession(sessionId: string, listener: () => void) {
  const set = listeners.get(sessionId) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(sessionId, set);

  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(sessionId);
  };
}

function write(sessionId: string, next: SessionState) {
  states.set(sessionId, next);
  listeners.get(sessionId)?.forEach((listener) => listener());
}

function update(
  sessionId: string,
  transition: (state: SessionState) => SessionState,
) {
  const current = getSessionState(sessionId);
  const next = transition(current);

  if (next !== current) {
    write(sessionId, next);
  }
}

export function stopSession(sessionId: string) {
  controllers.get(sessionId)?.abort();
  controllers.delete(sessionId);

  update(sessionId, (state) =>
    state.status === "streaming" ? { ...state, status: "stopped" } : state,
  );
}

export function clearSession(sessionId: string) {
  update(sessionId, (state) => {
    const failed = state.status === "error";

    if (!failed && state.items.length === 0 && state.startedAt === null) {
      return state;
    }

    return {
      status: failed ? "error" : "idle",
      items: [],
      error: state.error,
      startedAt: null,
    };
  });
}

export async function startSessionStream(sessionId: string, prompt: string) {
  if (controllers.has(sessionId)) return;

  const controller = new AbortController();
  controllers.set(sessionId, controller);

  write(sessionId, {
    status: "streaming",
    error: null,
    startedAt: Date.now(),
    items: [
      ...getSessionState(sessionId).items,
      { kind: "user", id: crypto.randomUUID(), text: prompt },
      { kind: "assistant", id: crypto.randomUUID(), text: "", closed: false },
    ],
  });

  try {
    const response = await apiResponse("/api/v1/sessions/conversation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, prompt }),
      signal: controller.signal,
    });

    await consumeStream(response, sessionId);
  } catch (error) {
    if (!controller.signal.aborted) {
      update(sessionId, (state) => ({
        ...state,
        status: "error",
        error:
          error instanceof Error
            ? error.message
            : "The reply failed to start.",
      }));
    }
  } finally {
    controllers.delete(sessionId);
    update(sessionId, (state) =>
      state.status === "streaming"
        ? {
            ...state,
            status: controller.signal.aborted ? "stopped" : "done",
          }
        : state,
    );
  }
}

async function consumeStream(response: Response, sessionId: string) {
  if (!response.body) {
    throw new Error("The reply stream was empty.");
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader();
  let buffer = "";

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += value;

    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      applyFrame(sessionId, buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
    }
  }
}

function applyFrame(sessionId: string, frame: string) {
  let event = "message";
  const dataLines: string[] = [];

  for (const line of frame.split("\n")) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return;

  let payload: unknown;
  try {
    payload = JSON.parse(dataLines.join("\n"));
  } catch {
    return;
  }

  applyEvent(sessionId, event, payload);
}

function applyEvent(sessionId: string, event: string, payload: unknown) {
  if (event === "text") {
    const text = (payload as { text?: string }).text ?? "";
    if (!text) return;

    update(sessionId, (state) => {
      const items = [...state.items];
      const last = items.at(-1);

      if (last && last.kind === "assistant" && !last.closed) {
        items[items.length - 1] = { ...last, text: last.text + text };
      } else {
        items.push({
          kind: "assistant",
          id: crypto.randomUUID(),
          text,
          closed: false,
        });
      }

      return { ...state, items };
    });
    return;
  }

  if (event === "tool_call") {
    const call = payload as { id: string; name: string; args: string };

    update(sessionId, (state) => ({
      ...state,
      items: [
        ...state.items.map((item) =>
          item.kind === "assistant" ? { ...item, closed: true } : item,
        ),
        {
          kind: "tool",
          id: call.id,
          name: call.name,
          args: call.args,
          status: "running",
          result: null,
        },
      ],
    }));
    return;
  }

  if (event === "tool_result") {
    const result = payload as { id: string; content: string };

    update(sessionId, (state) => ({
      ...state,
      items: state.items.map((item) =>
        item.kind === "tool" && item.id === result.id
          ? { ...item, status: "done", result: result.content }
          : item,
      ),
    }));
    return;
  }

  if (event === "done") {
    update(sessionId, (state) => ({ ...state, status: "done" }));
    return;
  }

  if (event === "error") {
    const error = payload as { message?: string };

    update(sessionId, (state) => ({
      ...state,
      status: "error",
      error: error.message ?? "The agent failed to answer.",
    }));
  }
}
