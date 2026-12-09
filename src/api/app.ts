import { env } from "@/env";
import { Context, Hono } from "hono";

const app = new Hono();

app.get("/health", async (c: Context) => {
  return c.text("OK");
});

export default {
  port: env.PORT,
  fetch: app.fetch,
};
