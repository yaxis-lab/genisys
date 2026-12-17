import type { Hook } from "@hono/zod-validator";

export const validationHook: Hook<any, any, any> = (result, c) => {
  if (result.success) return;
  return c.json(
    {
      success: false,
      data: null,
      error: "validation_failed",
      message: result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    },
    400,
  );
};
