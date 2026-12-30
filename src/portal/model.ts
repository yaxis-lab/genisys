import { env } from "@/env";
import { type ListModelsQuerySchema } from "@/validators/models";

const PORTAL_API_URL = env.PORTAL_API_URL;
const PORTAL_API_TOKEN = env.PORTAL_API_TOKEN;

export async function fetchModels(query: ListModelsQuerySchema) {
  const searchParams = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    searchParams.append(k, String(v));
  }
  const url = `${PORTAL_API_URL}/api/v1/provider/models?${searchParams.toString()}`;

  return fetch(url, {
    method: "GET",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${PORTAL_API_TOKEN}`,
    },
  });
}
