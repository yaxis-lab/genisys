import { useSyncExternalStore } from "react";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { api, type ApiError } from "@/lib/api";
import {
  getSessionState,
  startSessionStream,
  stopSession,
  subscribeSession,
} from "@/lib/session-stream";

export interface ToolMessage {
  toolCallId: string;
  name: string;
  args: string;
  status: "running" | "done" | "error";
  result: string | null;
}

export interface ConversationMessage {
  id: string;
  sessionId: string;
  role: string;
  content: string | ToolMessage | null;
  createdAt: number;
}

export interface ConversationResponse {
  success: boolean;
  data: ConversationMessage[];
  error: string | null;
  message: string;
  pagination: {
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

export interface ConversationQuery {
  sessionId?: string | null;
  limit?: number;
  cursor?: string | null;
}

export function conversationKey({
  sessionId,
  limit = 30,
  cursor,
}: ConversationQuery): string | null {
  if (!sessionId) return null;

  const params = new URLSearchParams({ limit: String(limit) });

  if (cursor) params.set("cursor", cursor);

  return `/api/v1/sessions/${sessionId}/conversation?${params.toString()}`;
}

const fetchConversation = (key: string) => api<ConversationResponse>(key);

export function useGetConversation(query: ConversationQuery) {
  const key = conversationKey(query);
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    ConversationResponse,
    ApiError
  >(key, fetchConversation);

  return {
    messages: data?.data ?? [],
    pagination: data?.pagination ?? null,
    hasMore: data?.pagination.hasMore ?? false,
    nextCursor: data?.pagination.nextCursor ?? null,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useInfiniteConversation(query: ConversationQuery) {
  const { data, error, size, setSize, isLoading, isValidating, mutate } =
    useSWRInfinite<ConversationResponse, ApiError>(
      (index, previous) => {
        if (index > 0 && !previous?.pagination.hasMore) return null;

        return conversationKey({
          ...query,
          cursor: index === 0 ? null : previous?.pagination.nextCursor,
        });
      },
      fetchConversation,
      { revalidateFirstPage: false },
    );

  const pages = data ?? [];
  const last = pages.at(-1);

  return {
    messages: pages.flatMap((page) => page.data),
    pagination: last?.pagination ?? null,
    hasMore: last?.pagination.hasMore ?? false,
    isLoading,
    isValidating,
    error: error ?? null,
    loadMore: () => setSize(size + 1),
    refresh: mutate,
  };
}

export function useSessionStream(sessionId: string) {
  const state = useSyncExternalStore(
    (listener) => subscribeSession(sessionId, listener),
    () => getSessionState(sessionId),
  );

  return {
    ...state,
    send: (prompt: string) => startSessionStream(sessionId, prompt),
    stop: () => stopSession(sessionId),
  };
}
