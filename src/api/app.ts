import { type Context, Hono } from "hono";
import { logger } from "hono/logger";
import { v1Router } from "@/api/v1/routes";

const app = new Hono();

app.use(logger());

// Routes
app.route("/api/v1", v1Router);

app.get("/health", async (c: Context) => {
  return c.text("OK");
});

export default app;
