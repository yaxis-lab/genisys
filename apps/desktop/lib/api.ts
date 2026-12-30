interface Runtime {
  apiBaseUrl: string;
  apiToken: string;
  portalWebUrl: string;
  platform: string;
}

let pending: Promise<Runtime | null> | null = null;

function runtime() {
  if (typeof window === "undefined" || !window.keppler) {
    return Promise.resolve(null);
  }

  pending ??= window.keppler.runtime().catch(() => null);

  return pending;
}

async function endpoint() {
  const resolved = await runtime();

  return {
    baseUrl: resolved?.apiBaseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "",
    token: resolved?.apiToken ?? import.meta.env.VITE_API_TOKEN ?? "",
  };
}

let portal: string | null = null;

export function resetPortalToken() {
  portal = null;
}

export function portalToken() {
  if (portal) return Promise.resolve(portal);

  const read = window.keppler?.sessionToken;

  if (!read) return Promise.resolve("");

  return read()
    .then((token) => {
      if (token) portal = token;

      return token ?? "";
    })
    .catch(() => "");
}

export async function portalWebUrl() {
  return runtime().then((resolved) => resolved?.portalWebUrl ?? "");
}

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
  const { baseUrl, token } = await endpoint();
  const portal = await portalToken();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Api-Token": token } : {}),
      ...(portal ? { "X-Portal-Token": portal } : {}),
      ...init.headers,
    },
  });

  const body: unknown = await response.json().catch(() => null);

  if (response.status === 401) resetPortalToken();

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
  const { baseUrl, token } = await endpoint();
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

if (typeof window !== "undefined") {
  void portalToken();
}
