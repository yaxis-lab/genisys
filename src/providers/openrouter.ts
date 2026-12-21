import { OpenRouter } from "@openrouter/sdk";
import { env } from "@/env";
import { Message } from "@/chat";
import type { ToolDefinition, ToolSchema } from "@/types";

const openrouter = new OpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
});
export interface Tool {
  type: "function";
  function: ToolSchema;
}

export interface ChatCompletionRequest {
  model: string;
  messages: Message[];
  tools?: Tool[];
  toolChoice?: "auto" | "none" | "required";
  reasoning?: boolean;
}

export function parseTools(tools: ToolDefinition[]) {
  return tools.map((tool) => ({
    type: "function" as const,
    function: tool.schema,
  }));
}

export async function streamChatCompletion(
  request: ChatCompletionRequest,
  signal?: AbortSignal,
) {
  const chatRequest = {
    model: request.model,
    messages: request.messages,
    tools: request.tools,
    toolChoice: request.toolChoice,
    reasoning: request.reasoning ? { enabled: true } : undefined,
    stream: true,
  } as const;

  const stream = await openrouter.chat.send(
    { chatRequest },
    signal ? { signal } : undefined,
  );

  return stream;
}
