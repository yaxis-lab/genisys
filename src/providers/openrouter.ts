import { OpenRouter } from "@openrouter/sdk";
import { env } from "@/env";
import { Message } from "@/chat";
import type { ToolSchema } from "@/types";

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
}

export function parseTools(tools: ToolSchema[]) {
  return tools.map((tool) => ({
    type: "function" as const,
    function: tool,
  }));
}

export async function streamChatCompletion(request: ChatCompletionRequest) {
  const chatRequest = {
    model: request.model,
    messages: request.messages,
    tools: request.tools,
    toolChoice: request.toolChoice,
    stream: true,
  } as const;

  const stream = await openrouter.chat.send({
    chatRequest,
  });

  return stream;
}
