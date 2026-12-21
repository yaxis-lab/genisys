export function unwrap(value: unknown) {
  if (
    value !== null &&
    typeof value === "object" &&
    "success" in value &&
    "data" in value
  ) {
    const wrapper = value as {
      success?: boolean;
      data?: unknown;
      error?: string | null;
    };

    return wrapper.error ?? wrapper.data ?? null;
  }

  return value;
}

export function asText(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (value === null || value === undefined) {
    return "";
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
