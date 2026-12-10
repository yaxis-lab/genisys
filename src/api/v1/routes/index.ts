import { Hono } from "hono";
import { modelRouter } from "@/api/v1/routes/models";

export const v1Router = new Hono();

v1Router.route("/models", modelRouter);
