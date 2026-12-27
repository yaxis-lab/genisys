import { env } from "@/env";
import type { UsageQuerySchema } from "@/validators/usage";

const PORTAL_API_URL = env.PORTAL_API_URL;

function request(path: string, token: string) {
  return fetch(`${PORTAL_API_URL}${path}`, {
    method: "GET",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
}

function params(query: UsageQuerySchema) {
  const search = new URLSearchParams({ period: query.period });

  if (query.startDate) search.set("startDate", query.startDate);
  if (query.endDate) search.set("endDate", query.endDate);

  return search.toString();
}

export function fetchTokenUsage(query: UsageQuerySchema, token: string) {
  return request(`/api/v1/inference/usage?${params(query)}`, token);
}

export function fetchTokenCost(query: UsageQuerySchema, token: string) {
  return request(`/api/v1/inference/cost?${params(query)}`, token);
}

export function fetchTopModels(token: string) {
  return request("/api/v1/inference/usage/models", token);
}
