import { z } from "zod";
import { decodeCursor } from "@/api/utils/pagination";

export const cursorSchema = (...keys: string[]) =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? "cursor is not set" : "cursor must be a string",
    })
    .refine(
      (value) => {
        const cursor = decodeCursor(value);
        return cursor !== null && keys.every((key) => cursor[key] !== undefined);
      },
      {
        error:
          "cursor is invalid or belongs to another endpoint; send the nextCursor returned by the previous page",
      },
    );

export const paginationQuerySchema = () =>
  z.object({
    limit: z.coerce
      .number({ error: "limit must be an integer between 1 and 100" })
      .int({ error: "limit must be a whole number" })
      .min(1, { error: "limit must be at least 1" })
      .max(100, { error: "limit must be at most 100" })
      .default(20),
    page: z.coerce
      .number({ error: "page must be a whole number" })
      .int({ error: "page must be a whole number" })
      .min(1, { error: "page must be at least 1" })
      .default(1),
  });
