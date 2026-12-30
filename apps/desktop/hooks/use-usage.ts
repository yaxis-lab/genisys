import useSWR from "swr";
import { api, type ApiError } from "@/lib/api";

export type UsagePeriod = "daily" | "monthly";

export interface UsagePoint {
  date?: string;
  month?: string;
  label: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}

export interface CostPoint {
  date?: string;
  month?: string;
  label: string;
  cost: number;
}

interface UsageResponse {
  success: boolean;
  data: UsagePoint[];
  error: string | null;
  message: string;
}

interface CostResponse {
  success: boolean;
  data: CostPoint[];
  error: string | null;
  message: string;
}

export function usageKey(period: UsagePeriod) {
  return `/api/v1/usage?period=${period}`;
}

export function costKey(period: UsagePeriod) {
  return `/api/v1/usage/cost?period=${period}`;
}

const fetchUsage = (key: string) => api<UsageResponse>(key);
const fetchCost = (key: string) => api<CostResponse>(key);

export function useTokenUsage(period: UsagePeriod) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    UsageResponse,
    ApiError
  >(usageKey(period), fetchUsage);

  return {
    points: data?.data ?? [],
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useTokenCost(period: UsagePeriod) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    CostResponse,
    ApiError
  >(costKey(period), fetchCost);

  return {
    points: data?.data ?? [],
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export interface ModelUsageRow {
  modelId: string;
  modelName: string | null;
  organization: string | null;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

interface ModelsResponse {
  success: boolean;
  data: ModelUsageRow[];
  error: string | null;
  message: string;
}

const fetchTopModels = (key: string) => api<ModelsResponse>(key);

export function useTopModels() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    ModelsResponse,
    ApiError
  >("/api/v1/usage/models", fetchTopModels);

  return {
    models: data?.data ?? [],
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}
