import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { validationHook } from "@/api/v1/validation-hook";
import { getModels } from "@/api/v1/controllers/models/model-controller";
import { listModelsQuerySchema } from "@/api/v1/validators/providers";

export const modelRouter = new Hono();

modelRouter.get("/");
modelRouter.get(
  "/",
  zValidator("query", listModelsQuerySchema, validationHook),
  (c) => getModels(c, c.req.valid("query")),
);
