import { env } from "@/env";
import type { Message } from "@/chat";
import type { ToolSchema } from "@/types";

export interface PortalTool {
  type: "function";
  function: ToolSchema;
}

export interface PortalToolCallDelta {
  index: number;
  id?: string;
  function?: { name?: string; arguments?: string };
}

export interface PortalChunk {
  id: string;
  choices: {
    delta: {
      content?: string;
      reasoning?: string;
      toolCalls?: PortalToolCallDelta[];
    };
  }[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface ChatRequest {
  model: string;
  modelName?: string;
  messages: Message[];
  tools?: PortalTool[];
  toolChoice?: "auto" | "none" | "required";
  thinkingMode: boolean;
  reasoningLevel?: string;
  sessionId: string;
  requestId: string;
}

const ENDPOINT = `${env.PORTAL_API_URL}/api/v1/inference/chat`;

function toMessage(message: Message) {
  return {
    role: message.role,
    content: message.content,
    ...(message.name ? { name: message.name } : {}),
    ...(message.toolCallId ? { toolCallId: message.toolCallId } : {}),
    ...(message.toolCalls?.length ? { toolCalls: message.toolCalls } : {}),
  };
}

export async function streamChatCompletion(
  request: ChatRequest,
  token: string,
  signal?: AbortSignal,
) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      requestId: request.requestId,
      sessionId: request.sessionId,
      modelId: request.model,
      modelName: request.modelName,
      messages: request.messages.map(toMessage),
      tools: request.tools,
      toolChoice: request.toolChoice,
      thinkingMode: request.thinkingMode,
      reasoningLevel: request.reasoningLevel,
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(
      response.status === 401
        ? "Your session expired. Sign in again to keep chatting."
        : "The inference service could not be reached.",
    );
  }

  return readStream(response.body);
}

async function* readStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<PortalChunk> {
  const decoder = new TextDecoder();
  let buffer = "";

  for await (const bytes of body) {
    buffer += decoder.decode(bytes, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      let event = "message";
      let data = "";

      for (const line of part.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        if (line.startsWith("data:")) data += line.slice(5).trim();
      }

      if (!data) continue;

      const payload = JSON.parse(data);

      if (event === "error") {
        throw new Error(payload.message ?? "The model request failed.");
      }

      if (event === "usage") {
        yield {
          id: "",
          choices: [],
          usage: {
            promptTokens: Number(payload.promptTokens ?? 0),
            completionTokens: Number(payload.completionTokens ?? 0),
            totalTokens: Number(payload.totalTokens ?? 0),
          },
        };
        continue;
      }

      if (event !== "chunk") continue;

      const delta = payload.choices?.[0]?.delta ?? {};
      const calls = Array.isArray(delta.toolCalls) ? delta.toolCalls : [];

      yield {
        id: payload.id ?? "",
        choices: [
          {
            delta: {
              ...(delta.content ? { content: delta.content } : {}),
              ...(delta.reasoning ? { reasoning: delta.reasoning } : {}),
              ...(calls.length > 0
                ? {
                    toolCalls: calls.map((call: any) => ({
                      index: call.index,
                      id: call.id,
                      function: call.function,
                    })),
                  }
                : {}),
            },
          },
        ],
      };
    }
  }
}
