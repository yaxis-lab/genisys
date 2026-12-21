import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  conversation,
  getConversation,
  getSession,
  getSessions,
  stopConversation,
} from "@/api/v1/controllers/agent/session-controller";
import {
  conversationBodySchema,
  listSessionConversationSchema,
  listSessionsSchema,
  sessionIdSchema,
} from "@/api/v1/validators/session";
import { validationHook } from "@/api/v1/validation-hook";

export const sessionRouter = new Hono();

sessionRouter.get(
  "/",
  zValidator("query", listSessionsSchema, validationHook),
  (c) => getSessions(c, c.req.valid("query")),
);
sessionRouter.get(
  "/:sessionId",
  zValidator("param", sessionIdSchema, validationHook),
  (c) => getSession(c, c.req.valid("param")),
);

sessionRouter.post(
  "/conversation",
  zValidator("json", conversationBodySchema, validationHook),
  (c) => conversation(c, c.req.valid("json")),
);
sessionRouter.post(
  "/conversation/stop",
  zValidator("json", sessionIdSchema, validationHook),
  (c) => stopConversation(c, c.req.valid("json")),
);
sessionRouter.get(
  "/:sessionId/conversation",
  zValidator("param", sessionIdSchema, validationHook),
  zValidator("query", listSessionConversationSchema, validationHook),
  (c) => getConversation(c, c.req.valid("param"), c.req.valid("query")),
);
