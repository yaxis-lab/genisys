import { and, eq, gt, lt, or, type SQL } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

export type CursorValue = string | number | Date;
export type Cursor = Record<string, CursorValue>;

export interface Pagination {
  limit: number;
  page: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
}

export interface Page<T> {
  data: T[];
  pagination: Pagination;
}

const CURSOR_VERSION = 1;

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify({ v: CURSOR_VERSION, k: cursor })).toString("base64url");
}

export function decodeCursor(raw: string): Cursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
      v?: number;
      k?: unknown;
    };

    if (parsed.v !== CURSOR_VERSION || typeof parsed.k !== "object" || parsed.k === null) {
      return null;
    }

    const entries = Object.entries(parsed.k);

    if (entries.length === 0) {
      return null;
    }

    if (!entries.every(([, value]) => typeof value === "string" || typeof value === "number")) {
      return null;
    }

    return Object.fromEntries(entries) as Cursor;
  } catch {
    return null;
  }
}

export function keysetAfter(columns: AnySQLiteColumn[], cursor: CursorValue[]): SQL {
  return or(
    ...columns.map((column, index) =>
      and(
        ...columns.slice(0, index).map((prior, position) => eq(prior, cursor[position]!)),
        gt(column, cursor[index]!),
      ),
    ),
  )!;
}

export function keysetBefore(columns: AnySQLiteColumn[], cursor: CursorValue[]): SQL {
  return or(
    ...columns.map((column, index) =>
      and(
        ...columns.slice(0, index).map((prior, position) => eq(prior, cursor[position]!)),
        lt(column, cursor[index]!),
      ),
    ),
  )!;
}

export function toPage<T>(
  rows: T[],
  limit: number,
  page: number,
  totalCount: number,
): Page<T> {
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return {
    data: rows,
    pagination: {
      limit,
      page,
      totalCount,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}
