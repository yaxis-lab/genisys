import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { randomUUID } from "crypto";
import { and, desc, eq, type SQL } from "drizzle-orm";
import { streamAgent } from "@/agent";
import { Message } from "@/chat";
import db from "@/db";
import { conversationTable, sessionTable } from "@/db/schema/session";
import type {
  ConversationBodySchema,
  ListSessionConversationSchema,
  SessionIdSchema,
} from "@/api/v1/validators/session";
import { decodeCursor, keysetBefore, toPage } from "@/api/v1/pagination";

export async function getConversation(
  c: Context,
  params: SessionIdSchema,
  query: ListSessionConversationSchema,
) {
  try {
    const sessionId = params.sessionId;
    const [session] = await db
      .select()
      .from(sessionTable)
      .where(eq(sessionTable.id, sessionId))
      .limit(1);

    if (!session) {
      return c.json(
        {
          success: false,
          data: null,
          message: "not_found",
          error: "Session not found",
        },
        404,
      );
    }

    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const filters: SQL[] = [eq(conversationTable.sessionId, sessionId)];

    if (cursor) {
      filters.push(
        keysetBefore(
          [conversationTable.createdAt, conversationTable.id],
          [new Date(Number(cursor.createdAt)), String(cursor.id)],
        ),
      );
    }

    const rows = await db
      .select()
      .from(conversationTable)
      .where(and(...filters))
      .orderBy(desc(conversationTable.createdAt), desc(conversationTable.id))
      .limit(query.limit + 1);

    const page = toPage(rows, query.limit, (row) => ({
      createdAt: row.createdAt.getTime(),
      id: row.id,
    }));

    return c.json({
      success: true,
      data: page.data.map((row) => ({
        id: row.id,
        sessionId: row.sessionId,
        role: row.role,
        content:
          typeof row.content === "string"
            ? row.content
            : String(row.content ?? ""),
        createdAt: row.createdAt.getTime(),
      })),
      error: null,
      message: "success",
      pagination: page.pagination,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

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
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }

  let response = "";
  const messages = [new Message({ role: "user", content: body.prompt })];

  return streamSSE(c, async (stream) => {
    try {
      for await (const event of streamAgent(messages)) {
        if (stream.aborted) break;

        if (event.type === "text") {
          response += event.text;
        }

        await stream.writeSSE({
          event: event.type,
          data: JSON.stringify(event),
        });
      }

      if (!stream.aborted) {
        await db.insert(conversationTable).values({
          role: "assistant",
          conversationId: randomUUID(),
          sessionId: body.sessionId,
          content: response,
        });

        await stream.writeSSE({ event: "done", data: "{}" });
      }
    } catch (error) {
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({
          success: false,
          data: null,
          error: "internal_server_error",
          message: "The agent stopped before it could finish this reply.",
        }),
      });
    }
  });
}
