import { OpenRouter } from "@openrouter/sdk";
import { env } from "@/env";
import { Message } from "@/chat";
import type { Plugin } from "@/plugins";
import type { ToolSchema } from "@/types";

const openrouter = new OpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
});

export const allowedModels = [
  {
    model: "nvidia/nemotron-3.5-super-vl:free",
  },
  {
    model: "deepseek-v14-1017",
  },
] as const;

export type AllowedModel = (typeof allowedModels)[number]["model"];
export interface Tool {
  type: "function";
  function: ToolSchema;
}

export interface ChatCompletionRequest {
  model: AllowedModel;
  messages: Message[];
  tools?: Tool[];
}

export async function streamChatCompletion(request: ChatCompletionRequest) {
  const chatRequest = {
    model: request.model,
    messages: request.messages,
    tools: request.tools,
    stream: true,
  } as const;

  const stream = await openrouter.chat.send({
    chatRequest,
  });

  return stream;
}

export function parsePlugins(plugins: Plugin[]) {
  return plugins.map((plugin) => ({
    type: "function" as const,
    function: plugin.schema,
  }));
}
