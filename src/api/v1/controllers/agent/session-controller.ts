import type { Context } from "hono";
import { randomUUID } from "crypto";
import db from "@/db";
import { conversationTable } from "@/db/schema/session";
import type { ConversationBodySchema } from "@/api/v1/validators/session";

export async function conversation(c: Context, body: ConversationBodySchema) {
  try {
    const conversationId = randomUUID();
    await db.insert(conversationTable).values({
      role: "user",
      conversationId,
      sessionId: body.sessionId,
      content: body.prompt,
    });

    

    return c.json({ conversationId }, 201);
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
}
