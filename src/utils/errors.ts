export function describeError(error: unknown) {
  const raw = error as {
    code?: number;
    status?: number;
    message?: string;
    error?: {
      code?: number;
      message?: string;
      metadata?: { headers?: Record<string, string> };
    };
    metadata?: { headers?: Record<string, string> };
  };

  const detail = raw.error ?? raw;
  const status = detail.code ?? raw.code ?? raw.status;
  const message = detail.message ?? raw.message;
  const headers = detail.metadata?.headers ?? raw.metadata?.headers;

  if (status === 429) {
    const reset = Number(headers?.["X-RateLimit-Reset"]);
    const when = Number.isFinite(reset)
      ? new Date(reset).toLocaleString()
      : "after the daily reset";

    return {
      code: "rate_limit_exceeded",
      message: `The model's daily free request limit is used up. It resets ${when}, or add credits to the OpenRouter account for more requests.`,
    };
  }

  if (status === 402) {
    return {
      code: "insufficient_credits",
      message: "The OpenRouter account has no credits left for this model.",
    };
  }

  if (message) {
    return { code: "agent_failed", message };
  }

  return {
    code: "internal_server_error",
    message: "The agent stopped before it could finish this reply.",
  };
}
