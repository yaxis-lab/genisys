import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { getModels } from "@/api/v1/controllers/models/model-controller";
import { validationHook } from "@/validators/validation-hook";
import { listModelsQuerySchema } from "@/validators/models";

export const modelRouter = new Hono();

modelRouter.get(
  "/",
  zValidator("query", listModelsQuerySchema, validationHook),
  (c) => getModels(c, c.req.valid("query")),
);
