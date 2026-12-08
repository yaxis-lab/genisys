import { streamChatCompletion, parsePlugins } from "@/providers/openrouter";
import { plugins } from "@/plugins";
import type { Message } from "./chat";
import { scrape } from "./plugins/web";

async function buildContext() {

}

async function run() {
  const tools = parsePlugins(plugins);
  const messages: Message[] = [
    {
      role: "system",
      content: "You are a friendly chatbot.",
    },
    {
      role: "user",
      content:
        "Use the scrape tool to scrape https://books.toscrape.com/ and return the output",
    },
  ];

  const stream = await streamChatCompletion({
    model: "nvidia/nemotron-3.5-super-vl:free",
    messages,
    tools,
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
      console.log(
        "\nReasoning tokens:",
        chunk.usage.completionTokensDetails?.reasoningTokens,
      );
    }
  }

  const requestedTools = Object.values(toolCalls);

  console.log({ requestedTools });

  if (requestedTools.length === 0) {
    return;
  }

  for (const call of requestedTools) {
    const plugin = plugins.find((plugin) => plugin.name === call.name);

    if (!plugin) {
      continue;
    }

    try {
      const args = JSON.parse(call.arguments);
      if (call.name === "scrape") {
        const result = await scrape(args);
        console.log({ result });
      }
    } catch (error) {}
  }
}

run();
