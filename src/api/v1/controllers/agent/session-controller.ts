import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { randomUUID } from "crypto";
import { and, asc, count, desc, eq, type SQL } from "drizzle-orm";
import { streamAgent } from "@/agent";
import { generateTitle, initialName } from "@/utils/session";
import { Message, type Role } from "@/chat";
import db from "@/db";
import { conversationTable, sessionTable } from "@/db/schema/session";
import type {
  ConversationBodySchema,
  ListSessionConversationSchema,
  ListSessionsSchema,
  SessionIdSchema,
} from "@/validators/session";
import { toPage } from "@/api/utils/pagination";

interface Run {
  controller: AbortController;
  done: Promise<void>;
}

const running = new Map<string, Run>();

export async function stopConversation(c: Context, params: SessionIdSchema) {
  const run = running.get(params.sessionId);

  if (!run) {
    return c.json({
      success: true,
      data: { stopped: false },
      error: null,
      message: "The session is not answering.",
    });
  }

  run.controller.abort();

  await Promise.race([
    run.done,
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);

  return c.json({
    success: true,
    data: { stopped: true },
    error: null,
    message: "success",
  });
}

export async function getSessions(c: Context, query: ListSessionsSchema) {
  try {
    const total = await db.select({ value: count() }).from(sessionTable);
    const totalCount = total[0]?.value ?? 0;

    const rows = await db
      .select()
      .from(sessionTable)
      .orderBy(desc(sessionTable.createdAt), desc(sessionTable.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);

    const page = toPage(rows, query.limit, query.page, totalCount);

    return c.json({
      success: true,
      data: page.data.map((row) => ({
        id: row.id,
        name: row.name,
        archived: row.archived,
        pinned: row.pinned,
        createdAt: row.createdAt?.getTime() ?? 0,
        updatedAt: row.updatedAt?.getTime() ?? 0,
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

export async function getSession(c: Context, params: SessionIdSchema) {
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

    return c.json(
      {
        success: true,
        data: session,
        error: null,
        message: "success",
      },
      200,
    );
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

    const total = await db
      .select({ value: count() })
      .from(conversationTable)
      .where(eq(conversationTable.sessionId, sessionId));

    const totalCount = total[0]?.value ?? 0;

    const rows = await db
      .select()
      .from(conversationTable)
      .where(eq(conversationTable.sessionId, sessionId))
      .orderBy(desc(conversationTable.createdAt), desc(conversationTable.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);

    const page = toPage(rows, query.limit, query.page, totalCount);

    return c.json({
      success: true,
      data: page.data.map((row) => ({
        id: row.id,
        sessionId: row.sessionId,
        conversationId: row.conversationId,
        role: row.role,
        content: row.content,
        toolCallId: row.toolCallId,
        toolIcon: row.toolIcon,
        toolName: row.toolName,
        toolArgs: row.toolArgs,
        toolStatus: row.toolStatus,
        reasoningContent: row.reasoningContent,
        promptTokens: row.promptTokens,
        completionTokens: row.completionTokens,
        totalTokens: row.totalTokens,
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
  const portalToken = c.req.header("x-portal-token");

  if (!portalToken) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to continue.",
      },
      401,
    );
  }

  let session: { id: string; name: string } | null = null;

  try {
    const sessions = await db
      .select({
        id: sessionTable.id,
        name: sessionTable.name,
      })
      .from(sessionTable)
      .where(eq(sessionTable.id, body.sessionId))
      .limit(1);
    session = sessions[0] ?? null;

    await db
      .insert(sessionTable)
      .values({ id: body.sessionId, name: initialName(body.prompt) })
      .onConflictDoNothing({ target: sessionTable.id });

    await db.insert(conversationTable).values({
      role: "user",
      conversationId: randomUUID(),
      sessionId: body.sessionId,
      content: { success: true, data: body.prompt, error: null },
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

  const conversation = await db
    .select()
    .from(conversationTable)
    .where(eq(conversationTable.sessionId, body.sessionId))
    .orderBy(asc(conversationTable.createdAt));

  const messages = conversation
    .map((message) => {
      return new Message({
        role: message.role as Role,
        content: message.role === "tool" ? "" : JSON.stringify(message.content),
        toolCallId: message.toolCallId,
        toolName: message.toolName,
        toolArgs: message.toolArgs,
        toolResult:
          message.role === "tool" ? JSON.stringify(message.content) : null,
        timestamp: message.createdAt.getTime().toString(),
      });
    })
    .sort((a, b) => {
      return Number(a.timestamp ?? 0) - Number(b.timestamp ?? 0);
    });

  if (running.has(body.sessionId)) {
    return c.json(
      {
        success: false,
        data: null,
        error: "conflict",
        message: "This session is already answering.",
      },
      409,
    );
  }

  const controller = new AbortController();
  const disconnect = () => controller.abort();
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });

  running.set(body.sessionId, { controller, done });
  c.req.raw.signal.addEventListener("abort", disconnect);

  return streamSSE(c, async (stream) => {
    let tick = Date.now();
    const nextCreatedAt = () => new Date(tick++);
    let response = "";
    let reasoning = "";

    const toolRows = new Map<
      string,
      { conversationId: string; name: string; args: string }
    >();
    const usageByRequest = new Map<
      string,
      {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
      }
    >();

    try {
      try {
        for await (const event of streamAgent(
          messages,
          { sessionId: body.sessionId, signal: controller.signal },
          {
            model: body.modelId ?? "nvidia/nemotron-3.5-super-vl:free",
            modelName: body.modelName ?? undefined,
            authToken: portalToken,
            thinkingMode: body.thinkingMode,
            reasoningLevel: body.reasoningLevel,
          },
        )) {
          if (stream.aborted || controller.signal.aborted) break;

          if (event.type === "text") {
            response += event.text;
          }

          if (event.type === "reasoning") {
            reasoning += event.text;
          }

          if (event.type === "tool_call") {
            const toolConversationId = randomUUID();
            toolRows.set(event.id, {
              conversationId: toolConversationId,
              name: event.name,
              args: event.args,
            });

            await db.insert(conversationTable).values({
              role: "tool",
              conversationId: toolConversationId,
              sessionId: body.sessionId,
              toolCallId: event.id,
              toolIcon: event.icon,
              toolName: event.name,
              toolArgs: event.args,
              toolStatus: "running",
              content: {
                success: true,
                data: "",
                error: null,
              },
              createdAt: nextCreatedAt(),
            });
          }

          if (event.type === "tool_result") {
            const row = toolRows.get(event.id);

            if (row) {
              await db
                .update(conversationTable)
                .set({
                  toolCallId: event.id,
                  toolName: row.name,
                  toolArgs: row.args,
                  toolStatus: "done",
                  content: {
                    success: event.content?.success ?? false,
                    data: event.content?.data,
                    error: event.content?.error ?? "",
                  },
                  updatedAt: nextCreatedAt(),
                })
                .where(
                  eq(conversationTable.conversationId, row.conversationId),
                );
            }
          }

          if (event.type === "usage") {
            usageByRequest.set(event.id, {
              promptTokens: event.promptTokens,
              completionTokens: event.completionTokens,
              totalTokens: event.totalTokens,
            });
          }

          await stream.writeSSE({
            event: event.type,
            data: JSON.stringify(event),
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) throw error;
      }

      if (controller.signal.aborted) {
        await db.insert(conversationTable).values({
          role: "assistant",
          conversationId: randomUUID(),
          sessionId: body.sessionId,
          content: {
            success: true,
            data: response,
            error: null,
          },
          modelId: body.modelId,
          modelName: body.modelName,
          thinkingMode: body.thinkingMode,
          reasoningLevel: body.reasoningLevel,
          reasoningContent: reasoning,
          createdAt: nextCreatedAt(),
        });

        await db
          .update(conversationTable)
          .set({ toolStatus: "stopped" })
          .where(
            and(
              eq(conversationTable.sessionId, body.sessionId),
              eq(conversationTable.toolStatus, "running"),
            ),
          );

        if (!stream.aborted) {
          await stream.writeSSE({ event: "stopped", data: "{}" });
        }
      } else if (!stream.aborted) {
        const usage = [...usageByRequest.values()].reduce(
          (total, item) => ({
            promptTokens: total.promptTokens + item.promptTokens,
            completionTokens: total.completionTokens + item.completionTokens,
            totalTokens: total.totalTokens + item.totalTokens,
          }),
          { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        );

        await db.insert(conversationTable).values({
          role: "assistant",
          conversationId: randomUUID(),
          sessionId: body.sessionId,
          content: {
            success: true,
            data: response,
            error: null,
          },
          modelId: body.modelId,
          modelName: body.modelName,
          thinkingMode: body.thinkingMode,
          reasoningLevel: body.reasoningLevel,
          reasoningContent: reasoning,
          promptTokens: usageByRequest.size > 0 ? usage.promptTokens : null,
          completionTokens:
            usageByRequest.size > 0 ? usage.completionTokens : null,
          totalTokens: usageByRequest.size > 0 ? usage.totalTokens : null,
          createdAt: nextCreatedAt(),
        });

        if (!session) {
          const title = await generateTitle(body.prompt, response, {
            model: body.modelId ?? "nvidia/nemotron-3.5-super-vl:free",
            modelName: body.modelName ?? undefined,
            token: portalToken,
            sessionId: body.sessionId,
          });

          if (title) {
            await db
              .update(sessionTable)
              .set({ name: title })
              .where(eq(sessionTable.id, body.sessionId));

            await stream.writeSSE({
              event: "title",
              data: JSON.stringify({ sessionId: body.sessionId, title }),
            });
          }
        }

        await stream.writeSSE({ event: "done", data: "{}" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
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
    } finally {
      running.delete(body.sessionId);
      c.req.raw.signal.removeEventListener("abort", disconnect);
      finish();
    }
  });
}
