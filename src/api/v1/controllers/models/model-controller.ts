import type { Context } from "hono";
import { and, asc, count, like, type SQL } from "drizzle-orm";
import db from "@/db";
import { modelTable } from "@/db/schema/providers";
import { toPage } from "@/api/v1/pagination";
import type { ListModelsQuerySchema } from "@/api/v1/validators/models";

export interface GroupedModel {
  id: string;
  name: string;
  modelId: string;
  active: boolean | null;
}

export async function getModels(c: Context, query: ListModelsQuerySchema) {
  try {
    const filters: SQL[] = [];

    if (query.search) {
      filters.push(like(modelTable.name, `%${query.search}%`));
    }

    const where = filters.length > 0 ? and(...filters) : undefined;

    const total = await db.select({ value: count() }).from(modelTable).where(where);
    const totalCount = total[0]?.value ?? 0;

    const rows = await db
      .select()
      .from(modelTable)
      .where(where)
      .orderBy(asc(modelTable.name), asc(modelTable.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);

    const page = toPage(rows, query.limit, query.page, totalCount);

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
