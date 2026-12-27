import { mutate } from "swr";
import { api, apiResponse, portalToken } from "@/lib/api";
import type { Content, ConversationMessage } from "@/types";

export type StreamStatus = "idle" | "streaming" | "done" | "stopped" | "error";

export interface SessionState {
  status: StreamStatus;
  items: ConversationMessage[];
  error: string | null;
  startedAt: number | null;
}

const EMPTY: SessionState = {
  status: "idle",
  items: [],
  error: null,
  startedAt: null,
};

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

type ToolFields = Pick<
  ConversationMessage,
  "toolCallId" | "toolIcon" | "toolName" | "toolArgs" | "toolStatus"
>;

function createMessage(
  sessionId: string,
  role: "user" | "assistant" | "tool" | "reasoning",
  content: Content,
  tool: Partial<ToolFields> = {},
): ConversationMessage {
  return {
    id: crypto.randomUUID(),
    sessionId,
    conversationId: crypto.randomUUID(),
    role,
    content,
    toolCallId: tool.toolCallId ?? null,
    toolIcon: tool.toolIcon ?? null,
    toolName: tool.toolName ?? null,
    toolArgs: tool.toolArgs ?? null,
    toolStatus: tool.toolStatus ?? null,
    reasoningContent: null,
    createdAt: Date.now(),
  };
}

export async function stopSession(sessionId: string) {
  const controller = controllers.get(sessionId);

  if (!controller) return;

  try {
    await api<{ success: boolean }>("/api/v1/sessions/conversation/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
  } catch {}

  controller.abort();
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

export interface ConversationConfig {
  modelId: string;
  modelName: string;
  thinkingMode: boolean;
  reasoningLevel: string;
}

export async function startSessionStream(
  sessionId: string,
  prompt: string,
  config: ConversationConfig,
) {
  if (controllers.has(sessionId)) return;

  const controller = new AbortController();
  controllers.set(sessionId, controller);

  write(sessionId, {
    status: "streaming",
    error: null,
    startedAt: Date.now(),
    items: [
      ...getSessionState(sessionId).items,
      createMessage(sessionId, "user", {
        success: true,
        data: prompt,
        error: null,
      }),
      createMessage(sessionId, "assistant", {
        success: true,
        data: "",
        error: null,
      }),
    ],
  });

  try {
    const token = await portalToken();
    const response = await apiResponse("/api/v1/sessions/conversation", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Portal-Token": token } : {}),
      },
      body: JSON.stringify({ sessionId, prompt, ...config }),
      signal: controller.signal,
    });

    await consumeStream(response, sessionId);
  } catch (error) {
    if (!controller.signal.aborted) {
      update(sessionId, (state) => ({
        ...state,
        status: "error",
        error:
          error instanceof Error ? error.message : "The reply failed to start.",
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

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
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

function withText(
  item: ConversationMessage,
  text: string,
): ConversationMessage {
  return {
    ...item,
    content: {
      ...item.content,
      data:
        (typeof item.content.data === "string" ? item.content.data : "") + text,
    },
  };
}

export type SessionTitleListener = (sessionId: string, title: string) => void;

const titleListeners = new Set<SessionTitleListener>();

export function onSessionTitle(listener: SessionTitleListener) {
  titleListeners.add(listener);

  return () => {
    titleListeners.delete(listener);
  };
}

function applyEvent(sessionId: string, event: string, payload: unknown) {
  if (event === "text") {
    const text = (payload as { text?: string }).text ?? "";
    if (!text) return;

    update(sessionId, (state) => {
      const items = [...state.items];
      const last = items.at(-1);

      if (last && last.role === "assistant") {
        items[items.length - 1] = withText(last, text);
      } else {
        items.push(
          withText(
            createMessage(sessionId, "assistant", {
              success: true,
              data: "",
              error: null,
            }),
            text,
          ),
        );
      }

      return { ...state, items };
    });
    return;
  }

  if (event === "reasoning") {
    const text = (payload as { text?: string }).text ?? "";
    if (!text) return;

    update(sessionId, (state) => {
      const items = [...state.items];
      const last = items.at(-1);

      if (last && last.role === "reasoning") {
        items[items.length - 1] = withText(last, text);
      } else {
        items.push(
          withText(
            createMessage(sessionId, "reasoning", {
              success: true,
              data: "",
              error: null,
            }),
            text,
          ),
        );
      }

      return { ...state, items };
    });
    return;
  }

  if (event === "tool_call") {
    const call = payload as {
      id: string;
      name: string;
      args: string;
      icon?: string;
    };

    update(sessionId, (state) => ({
      ...state,
      items: [
        ...state.items,
        createMessage(
          sessionId,
          "tool",
          { success: true, data: null, error: null },
          {
            toolCallId: call.id,
            toolIcon: call.icon ?? null,
            toolName: call.name,
            toolArgs: call.args,
            toolStatus: "running",
          },
        ),
      ],
    }));
    return;
  }

  if (event === "tool_result") {
    const result = payload as { id: string; content: string };

    update(sessionId, (state) => ({
      ...state,
      items: state.items.map((item) =>
        item.role === "tool" && item.toolCallId === result.id
          ? {
              ...item,
              toolStatus: "done",
              content: { success: true, data: result.content, error: null },
            }
          : item,
      ),
    }));
    return;
  }

  if (event === "title") {
    const { title } = payload as { title?: string };

    if (title) {
      for (const listener of titleListeners) listener(sessionId, title);

      void mutate(`/api/v1/sessions/${sessionId}`, undefined, {
        revalidate: true,
      });
    }

    return;
  }

  if (event === "stopped") {
    update(sessionId, (state) => ({ ...state, status: "stopped" }));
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
