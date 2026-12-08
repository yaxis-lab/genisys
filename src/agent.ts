import { streamChatCompletion, parseTools } from "@/providers/openrouter";
import { Message } from "@/chat";
import { scrape } from "@/tools/web";
import { tools } from "@/tools";
import { env } from "@/env";

async function run(messages: Message[]) {
  let totalToolCalls = 0;
  const maxToolCalls = env.MAX_TOOL_CALLS;

  while (true) {
    if (totalToolCalls > maxToolCalls) break;

    const stream = await streamChatCompletion({
      model: "nvidia/nemotron-3.5-super-vl:free",
      messages,
      tools: parseTools(tools),
    });

    let response = "";
    let toolCalls: Record<
      number,
      { id: string; name: string; arguments: string }
    > = {};

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        const content = delta.content;
        response += content;
        process.stdout.write(content);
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
      }
    }

    const requestedTools = Object.values(toolCalls);
    if (requestedTools.length === 0) {
      return;
    }

    totalToolCalls = totalToolCalls + requestedTools.length;

    for (const call of requestedTools) {
      const tool = tools.find((tool) => tool.name === call.name);
      if (!tool) continue;
      try {
        const args = JSON.parse(call.arguments);
        if (call.name === "scrape") {
          const result = await scrape(args);
          const toolMessage = new Message({
            role: "tool",
            content: JSON.stringify(result),
            name: call.name,
            toolCallId: call.id,
          });
          messages.push(toolMessage);
        }
      } catch (error) {}
    }
  }
}

const messsages: Message[] = [
  {
    role: "system",
    content: "You are a friendly assistant.",
  },
  {
    role: "user",
    content:
      "Use the scrape tool to scrape https://books.toscrape.com/ and return the output",
  },
];
run(messsages);
