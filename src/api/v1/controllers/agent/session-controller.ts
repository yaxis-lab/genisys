import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { randomUUID } from "crypto";
import { streamAgent } from "@/agent";
import { Message } from "@/chat";
import db from "@/db";
import { conversationTable, sessionTable } from "@/db/schema/session";
import type { ConversationBodySchema } from "@/api/v1/validators/session";

export async function conversation(c: Context, body: ConversationBodySchema) {
  try {
    await db
      .insert(sessionTable)
      .values({ id: body.sessionId, name: body.prompt.slice(0, 60) })
      .onConflictDoNothing({ target: sessionTable.id });

    await db.insert(conversationTable).values({
      role: "user",
      conversationId: randomUUID(),
      sessionId: body.sessionId,
      content: body.prompt,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        data: null,
        message: "internal_server_error",
        error: "Internal server error",
      },
      500,
    );
  }

  const messages = [new Message({ role: "user", content: body.prompt })];

  return streamSSE(c, async (stream) => {
    try {
      for await (const event of streamAgent(messages)) {
        if (stream.aborted) break;
        await stream.writeSSE({
          event: event.type,
          data: JSON.stringify(event),
        });
      }

      if (!stream.aborted) {
        await stream.writeSSE({ event: "done", data: "{}" });
      }
    } catch (error) {
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({
          message: "The agent stopped before it could finish this reply.",
        }),
      });
    }
  });
}
