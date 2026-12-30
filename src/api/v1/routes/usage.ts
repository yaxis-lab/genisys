import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  getTokenCost,
  getTokenUsage,
  getTopModels,
} from "@/api/v1/controllers/usage/usage-controller";
import { validationHook } from "@/validators/validation-hook";
import { usageQuerySchema } from "@/validators/usage";

export const usageRouter = new Hono();

usageRouter.get(
  "/",
  zValidator("query", usageQuerySchema, validationHook),
  (c) => getTokenUsage(c, c.req.valid("query")),
);

usageRouter.get(
  "/cost",
  zValidator("query", usageQuerySchema, validationHook),
  (c) => getTokenCost(c, c.req.valid("query")),
);

usageRouter.get("/models", (c) => getTopModels(c));
