import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { conversation } from "@/api/v1/controllers/agent/session-controller";
import { conversationBodySchema } from "@/api/v1/validators/session";
import { validationHook } from "@/api/v1/validation-hook";

export const sessionRouter = new Hono();

sessionRouter.post(
  "/conversation",
  zValidator("json", conversationBodySchema, validationHook),
  (c) => conversation(c, c.req.valid("json")),
);
