import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { validationHook } from "@/api/v1/validation-hook";
import {
  listModelsQuerySchema,
  providerIdSchema,
} from "@/api/v1/validators/providers";

const providerRouter = new Hono();

providerRouter.get("/");
providerRouter.get(
  "/:providerId/models",
  zValidator("param", providerIdSchema, validationHook),
  zValidator("query", listModelsQuerySchema, validationHook),
);
