import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { api, type ApiError } from "@/lib/api";
import type { ModelRecord, PageInfo } from "@/types";

export interface ModelsResponse {
  success: boolean;
  data: ModelRecord[];
  error: string | null;
  message: string;
  pagination: PageInfo;
}

export interface ModelsQuery {
  limit?: number;
  cursor?: string | null;
  search?: string;
}

export function modelsKey({
  limit = 10,
  cursor,
  search,
}: ModelsQuery): string | null {
  const params = new URLSearchParams({ limit: String(limit) });

  if (cursor) params.set("cursor", cursor);
  if (search) params.set("search", search);

  return `/api/v1/models?${params.toString()}`;
}

const fetchModels = (key: string) => api<ModelsResponse>(key);

export function useGetModels(query?: ModelsQuery) {
  const key = modelsKey(query ?? { limit: 10 });
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    ModelsResponse,
    ApiError
  >(key, fetchModels);

  return {
    models: data?.data ?? [],
    pagination: data?.pagination ?? null,
    hasMore: data?.pagination.hasMore ?? false,
    nextCursor: data?.pagination.nextCursor ?? null,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useInfiniteModels(query: ModelsQuery) {
  const { data, error, size, setSize, isLoading, isValidating, mutate } =
    useSWRInfinite<ModelsResponse, ApiError>(
      (index, previous) => {
        if (index > 0 && !previous?.pagination.hasMore) return null;

        return modelsKey({
          ...query,
          cursor: index === 0 ? null : previous?.pagination.nextCursor,
        });
      },
      fetchModels,
      { revalidateFirstPage: false },
    );

  const pages = data ?? [];
  const last = pages.at(-1);

  return {
    models: pages.flatMap((page) => page.data),
    pagination: last?.pagination ?? null,
    hasMore: last?.pagination.hasMore ?? false,
    isLoading,
    isValidating,
    error: error ?? null,
    loadMore: () => setSize(size + 1),
    refresh: mutate,
  };
}
