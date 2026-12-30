import { streamChatCompletion, type PortalTool } from "@/providers/portal";
import { Message } from "@/chat";
import { scrape } from "@/tools/web";
import { terminal } from "@/tools/terminal";
import {
  patchFile,
  readFile,
  searchFiles,
  writeFile,
} from "@/tools/file-system";
import { tools } from "@/tools";
import { env } from "@/env";
import type { ToolResult } from "@/types";
import type { ToolContext } from "@/tools/session";
import { withSystemPrompt } from "@/utils/prompt";

const handlers: Record<
  string,
  (args: any, context: ToolContext) => Promise<ToolResult>
> = {
  scrape,
  terminal,
  read_file: readFile,
  write_file: writeFile,
  patch_file: patchFile,
  search_files: searchFiles,
};
const toolIcons = new Map(tools.map((tool) => [tool.schema.name, tool.icon]));

export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "tool_call"; id: string; name: string; args: string; icon?: string }
  | { type: "tool_result"; id: string; name: string; content?: ToolResult }
  | {
      type: "usage";
      id: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };

export interface AgentOptions {
  model: string;
  modelName?: string;
  authToken: string;
  thinkingMode: boolean;
  reasoningLevel?: string;
}

const toolSchemas: PortalTool[] = tools.map((tool) => ({
  type: "function",
  function: tool.schema,
}));

export async function* streamAgent(
  messages: Message[],
  context: ToolContext,
  options: AgentOptions,
): AsyncGenerator<AgentEvent> {
  let totalToolCalls = 0;
  const maxToolCalls = env.MAX_TOOL_CALLS;
  const conversation = withSystemPrompt(messages);
  const signal = context.signal;

  while (true) {
    if (signal?.aborted || totalToolCalls > maxToolCalls) return;

    const stream = await streamChatCompletion(
      {
        model: options.model,
        modelName: options.modelName,
        messages: conversation,
        tools: toolSchemas,
        thinkingMode: options.thinkingMode,
        reasoningLevel: options.reasoningLevel,
        sessionId: context.sessionId,
        requestId: crypto.randomUUID(),
      },
      options.authToken,
      signal,
    );

    let text = "";
    let toolCalls: Record<
      number,
      { id: string; name: string; arguments: string }
    > = {};

    for await (const chunk of stream) {
      if (signal?.aborted) return;

      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        text += delta.content;
        yield { type: "text", text: delta.content };
      }

      if (delta?.reasoning) {
        yield { type: "reasoning", text: delta.reasoning };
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

    conversation.push(
      new Message({
        role: "assistant",
        content: text,
        toolCalls: requestedTools.map((call) => ({
          id: call.id,
          type: "function" as const,
          function: { name: call.name, arguments: call.arguments },
        })),
        timestamp: Date.now().toString(),
      }),
    );

    for (const call of requestedTools) {
      if (signal?.aborted) return;

      yield {
        type: "tool_call",
        id: call.id,
        name: call.name,
        args: call.arguments,
        icon: toolIcons.get(call.name),
      };

      const result = await invoke(call.name, call.arguments, context);
      const content = JSON.stringify(result);

      conversation.push(
        new Message({
          role: "tool",
          content,
          toolCallId: call.id,
          toolName: call.name,
          toolArgs: call.arguments,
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
  }
}

async function invoke(
  name: string,
  rawArguments: string,
  context: ToolContext,
): Promise<ToolResult> {
  const handler = handlers[name];

  if (!handler) {
    return { success: false, data: null, error: `Unknown tool: ${name}.` };
  }

  let args: unknown;

  try {
    args = JSON.parse(rawArguments === "" ? "{}" : rawArguments);
  } catch {
    return {
      success: false,
      data: null,
      error: "The tool arguments were not valid JSON.",
    };
  }

  try {
    return await handler(args, context);
  } catch (error) {
    return {
      success: false,
      data: null,
      error: error instanceof Error ? error.message : "The tool call failed.",
    };
  }
}

export async function run(messages: Message[], options: AgentOptions) {
  for await (const event of streamAgent(messages, { sessionId: "local" }, options)) {
    if (event.type === "text") {
      process.stdout.write(event.text);
    }
  }
}
