import { type Context, Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { v1Router } from "@/api/v1/routes";
import { tokensMatch } from "@/runtime";

const app = new Hono();

const ALLOWED_ORIGINS = new Set(["http://localhost:5173", "http://127.0.0.1:5173"]);

app.use(logger());

app.use(
  cors({
    origin: (origin) => (ALLOWED_ORIGINS.has(origin) ? origin : null),
    allowHeaders: ["Content-Type", "X-Api-Token"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.use("/api/*", async (c, next) => {
  if (c.req.path === "/health") return next();
  if (!tokensMatch(c.req.header("x-api-token") ?? "")) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Missing or invalid API token",
      },
      401,
    );
  }
  return next();
});

// Routes
app.route("/api/v1", v1Router);

app.get("/health", async (c: Context) => {
  return c.text("OK");
});

export default app;
