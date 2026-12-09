import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { validationHook } from "@/api/v1/validation-hook";
import { getModels } from "@/api/v1/controllers/providers/model-controller";
import {
  listModelsQuerySchema,
  providerIdSchema,
} from "@/api/v1/validators/providers";

export const providerRouter = new Hono();

providerRouter.get("/");
providerRouter.get(
  "/:providerId/models",
  zValidator("param", providerIdSchema, validationHook),
  zValidator("query", listModelsQuerySchema, validationHook),
  (c) => getModels(c, c.req.valid("param"), c.req.valid("query")),
);
