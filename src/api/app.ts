import { type Context, Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { v1Router } from "@/api/v1/routes";
import { tokensMatch } from "@/runtime";

const app = new Hono();

const LOOPBACK_ORIGIN = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;
const LOOPBACK_HOST = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

app.use(logger());

app.use(async (c, next) => {
  const host = (c.req.header("host") ?? "").replace(/:\d+$/, "");

  if (host !== "" && !LOOPBACK_HOST.has(host)) {
    return c.json(
      {
        success: false,
        data: null,
        error: "forbidden_host",
        message: "Requests must address the loopback interface",
      },
      403,
    );
  }

  return next();
});

app.use(
  cors({
    origin: (origin) => (LOOPBACK_ORIGIN.test(origin) ? origin : null),
    allowHeaders: ["Content-Type", "X-Api-Token", "X-Portal-Token"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.use("/api/*", async (c, next) => {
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
