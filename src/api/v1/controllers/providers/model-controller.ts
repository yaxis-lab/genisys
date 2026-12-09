import type { Context } from "hono";
import type {
  ListModelsQuerySchema,
  ProviderIdSchema,
} from "@/api/v1/validators/providers";
import db from "@/db";
import { modelTable } from "@/db/schema/providers";

export async function getModels(
  c: Context,
  param: ProviderIdSchema,
  query: ListModelsQuerySchema,
) {
  try {
    const providerId = param.providerId;
    const limit = query.limit;
    const cursor = query.cursor;

    const models = await db.select().from(modelTable);

    return c.json({
      success: true,
      data: models,
      error: null,
      message: "",
    });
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
