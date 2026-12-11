import { Hono } from "hono";
import { modelRouter } from "@/api/v1/routes/models";
import { sessionRouter } from "@/api/v1/routes/session";

export const v1Router = new Hono();

v1Router.route("/models", modelRouter);
v1Router.route("/sessions", sessionRouter);
