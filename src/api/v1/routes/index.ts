import { Hono } from "hono";
import { providerRouter } from "@/api/v1/routes/providers";

export const v1Router = new Hono();

v1Router.route("/providers", providerRouter);
