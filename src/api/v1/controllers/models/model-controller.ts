import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ListModelsQuerySchema } from "@/validators/models";
import { fetchModels } from "@/portal/model";

export async function getModels(c: Context, query: ListModelsQuerySchema) {
  try {
    const response = await fetchModels(query);
    const data = await response.json();
    const status = response.status;

    return c.json(data, status as ContentfulStatusCode);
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
