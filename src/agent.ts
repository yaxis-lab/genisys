import { streamChatCompletion, parseTools } from "@/providers/openrouter";
import { Message } from "@/chat";
import { scrape } from "@/tools/web";
import { terminal } from "@/tools/terminal";
import { tools } from "@/tools";
import { env } from "@/env";
import type { ToolResult } from "@/types";

const handlers: Record<string, (args: any) => Promise<ToolResult>> = {
  scrape,
  terminal,
};

export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "tool_call"; id: string; name: string; args: string }
  | { type: "tool_result"; id: string; name: string; content?: ToolResult }
  | {
      type: "usage";
      id: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };

export async function* streamAgent(
  messages: Message[],
): AsyncGenerator<AgentEvent> {
  let totalToolCalls = 0;
  const maxToolCalls = env.MAX_TOOL_CALLS;

  while (true) {
    if (totalToolCalls > maxToolCalls) return;

    const stream = await streamChatCompletion({
      model: "nvidia/nemotron-3.5-super-vl:free",
      messages,
      tools: parseTools(tools),
    });

    let toolCalls: Record<
      number,
      { id: string; name: string; arguments: string }
    > = {};

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        yield { type: "text", text: delta.content };
      }

      if (delta?.toolCalls) {
        for (const call of delta.toolCalls) {
          const index = call.index;

          if (!toolCalls[index]) {
            toolCalls[index] = {
              id: call.id ?? "",
              name: call.function?.name ?? "",
              arguments: "",
            };
          }
          if (call.id) {
            toolCalls[index]!.id = call.id;
          }
          if (call.function?.name) {
            toolCalls[index].name = call.function.name;
          }
          if (call.function?.arguments) {
            toolCalls[index].arguments = call.function.arguments;
          }
        }
      }

      if (chunk.usage) {
        yield {
          type: "usage",
          id: chunk.id,
          promptTokens: chunk.usage.promptTokens,
          completionTokens: chunk.usage.completionTokens,
          totalTokens: chunk.usage.totalTokens,
        };
      }
    }

    const requestedTools = Object.values(toolCalls);
    if (requestedTools.length === 0) return;

    totalToolCalls = totalToolCalls + requestedTools.length;

    for (const call of requestedTools) {
      const tool = tools.find((tool) => tool.name === call.name);
      if (!tool) continue;

      yield {
        type: "tool_call",
        id: call.id,
        name: call.name,
        args: call.arguments,
      };

      try {
        const args = JSON.parse(call.arguments);
        const handler = handlers[call.name];

        if (handler) {
          const result = await handler(args);
          const content = JSON.stringify(result);
          messages.push(
            new Message({
              role: "tool",
              content: "",
              toolCallId: call.id,
              toolName: call.name,
              toolArgs: args,
              toolResult: content,
              timestamp: Date.now().toString(),
            }),
          );
          yield {
            type: "tool_result",
            id: call.id,
            name: call.name,
            content: result,
          };
        }
      } catch (error) {}
    }
  }
}

export async function run(messages: Message[]) {
  for await (const event of streamAgent(messages)) {
    if (event.type === "text") {
      process.stdout.write(event.text);
    }
  }
}
