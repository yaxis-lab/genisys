import type { Context } from "hono";
import { and, asc, like, type SQL } from "drizzle-orm";
import type { ListModelsQuerySchema } from "@/api/v1/validators/providers";
import { decodeCursor, keysetAfter, toPage } from "@/api/v1/pagination";
import db from "@/db";
import { modelTable } from "@/db/schema/providers";

export interface GroupedModel {
  id: string;
  name: string;
  modelId: string;
  active: boolean | null;
}

export async function getModels(c: Context, query: ListModelsQuerySchema) {
  try {
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const filters: SQL[] = [];

    if (query.search) {
      filters.push(like(modelTable.name, `%${query.search}%`));
    }

    if (cursor) {
      filters.push(
        keysetAfter(
          [modelTable.name, modelTable.id],
          [String(cursor.name), String(cursor.id)],
        ),
      );
    }

    const rows = await db
      .select()
      .from(modelTable)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(asc(modelTable.name), asc(modelTable.id))
      .limit(query.limit + 1);

    const page = toPage(rows, query.limit, (row) => ({
      name: row.name,
      id: row.id,
    }));

    return c.json({
      success: true,
      data: page.data,
      error: null,
      message: "success",
      pagination: page.pagination,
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
