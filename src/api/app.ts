import { type Context, Hono } from "hono";
import { logger } from "hono/logger";

const app = new Hono();

app.use(logger());

app.get("/health", async (c: Context) => {
  return c.text("OK");
});

export default app;
