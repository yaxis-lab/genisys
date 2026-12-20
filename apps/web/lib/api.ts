const runtime = typeof window === "undefined" ? undefined : window.genisys;
const baseUrl = runtime?.apiBaseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "";
const token = runtime?.apiToken ?? import.meta.env.VITE_API_TOKEN ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function errorMessage(body: unknown, status: number): string {
  const payload = body as { message?: unknown } | null;
  const message = payload?.message;

  if (Array.isArray(message)) {
    return message
      .map((issue) => String((issue as { message?: string }).message ?? ""))
      .filter((text) => text.length > 0)
      .join(", ");
  }

  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  return `Request failed with status ${status}`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Api-Token": token } : {}),
      ...init.headers,
    },
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      errorMessage(body, response.status),
      response.status,
      body,
    );
  }

  return body as T;
}

export async function apiResponse(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(token ? { "X-Api-Token": token } : {}),
      ...init.headers,
    },
  });

  if (response.ok) {
    return response;
  }

  const body: unknown = await response.json().catch(() => null);

  throw new ApiError(
    errorMessage(body, response.status),
    response.status,
    body,
  );
}

export const apiBaseUrl = baseUrl;
