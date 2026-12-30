import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { UsageQuerySchema } from "@/validators/usage";
import {
  fetchTokenCost,
  fetchTokenUsage,
  fetchTopModels,
} from "@/portal/usage";

export async function getTokenUsage(c: Context, query: UsageQuerySchema) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read usage.",
      },
      401,
    );
  }

  try {
    const response = await fetchTokenUsage(query, token);
    const data = await response.json();

    return c.json(data, response.status as ContentfulStatusCode);
  } catch (error) {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

export async function getTokenCost(c: Context, query: UsageQuerySchema) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read usage.",
      },
      401,
    );
  }

  try {
    const response = await fetchTokenCost(query, token);
    const data = await response.json();

    return c.json(data, response.status as ContentfulStatusCode);
  } catch (error) {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

export async function getTopModels(c: Context) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read usage.",
      },
      401,
    );
  }

  try {
    const response = await fetchTopModels(token);
    const data = await response.json();

    return c.json(data, response.status as ContentfulStatusCode);
  } catch (error) {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}
