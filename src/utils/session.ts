import { z } from "zod";
import { Message } from "@/chat";
import { streamChatCompletion, type PortalTool } from "@/providers/portal";

const MAX_LENGTH = 60;

export const namingSchema = z.object({
  title: z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(2).max(MAX_LENGTH)),
});

export function initialName(prompt: string) {
  const name = prompt.replace(/\s+/g, " ").trim();
  return (name === "" ? "New session" : name).slice(0, MAX_LENGTH);
}

const INSTRUCTIONS =
  "You name conversations. Call name_session once with a short title that says what the user asked for.";

export async function generateTitle(
  prompt: string,
  reply: string,
  options: { model: string; modelName?: string; token: string; sessionId: string },
) {
  const tool: PortalTool = {
    type: "function",
    function: {
      name: "name_session",
      description: "Set the name of this conversation.",
      parameters: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description:
              "Conversation title: two to six plain words describing the task. No quotes, no trailing punctuation.",
            minLength: 2,
            maxLength: MAX_LENGTH,
          },
        },
        required: ["title"],
        additionalProperties: false,
      },
    },
  };

  try {
    const stream = await streamChatCompletion({
      model: options.model,
      modelName: options.modelName,
      messages: [
        new Message({ role: "system", content: INSTRUCTIONS }),
        new Message({
          role: "user",
          content: `Request:\n${prompt.slice(0, 1500)}\n\nReply:\n${reply.slice(0, 800)}`,
        }),
      ],
      tools: [tool],
      toolChoice: "required",
      thinkingMode: false,
      sessionId: options.sessionId,
      requestId: crypto.randomUUID(),
    }, options.token);

    let name = "";
    let raw = "";

    for await (const chunk of stream) {
      for (const call of chunk.choices[0]?.delta?.toolCalls ?? []) {
        if (call.function?.name) {
          name = call.function.name;
        }

        if (call.function?.arguments) {
          raw += call.function.arguments;
        }
      }
    }

    if (name !== tool.function.name || raw === "") {
      return null;
    }

    const parsed = namingSchema.safeParse(JSON.parse(raw));

    return parsed.success ? parsed.data.title : null;
  } catch {
    return null;
  }
}
