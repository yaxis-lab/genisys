import { useEffect, useSyncExternalStore } from "react";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { api, type ApiError } from "@/lib/api";
import {
  getSessionState,
  onSessionTitle,
  startSessionStream,
  stopSession,
  subscribeSession,
  type ConversationConfig,
} from "@/lib/session-stream";
import type { ConversationMessage, PageInfo, Session } from "@/types";

export interface ConversationResponse {
  success: boolean;
  data: ConversationMessage[];
  error: string | null;
  message: string;
  pagination: PageInfo;
}

export interface ConversationQuery {
  sessionId?: string | null;
  limit?: number;
  page?: number;
}

export function conversationKey({
  sessionId,
  limit = 30,
  page = 1,
}: ConversationQuery): string | null {
  if (!sessionId) return null;

  const params = new URLSearchParams({
    limit: String(limit),
    page: String(page),
  });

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

        return conversationKey({ ...query, page: index + 1 });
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
    loadLess: () => setSize(1),
    refresh: mutate,
  };
}

export interface SessionsResponse {
  success: boolean;
  data: Session[];
  error: string | null;
  message: string;
  pagination: PageInfo;
}

export interface SessionsQuery {
  limit?: number;
  page?: number;
}

export function sessionsKey({ limit = 20, page = 1 }: SessionsQuery = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    page: String(page),
  });

  return `/api/v1/sessions?${params.toString()}`;
}

const fetchSessions = (key: string) => api<SessionsResponse>(key);

export function useGetSessions(query: SessionsQuery = {}) {
  const key = sessionsKey(query);
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    SessionsResponse,
    ApiError
  >(key, fetchSessions);

  return {
    sessions: data?.data ?? [],
    pagination: data?.pagination ?? null,
    hasMore: data?.pagination.hasMore ?? false,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useInfiniteSessions(query: SessionsQuery = {}) {
  const { data, error, size, setSize, isLoading, isValidating, mutate } =
    useSWRInfinite<SessionsResponse, ApiError>(
      (index, previous) => {
        if (index > 0 && !previous?.pagination.hasMore) return null;

        return sessionsKey({ ...query, page: index + 1 });
      },
      fetchSessions,
      { revalidateFirstPage: false },
    );

  useEffect(() => onSessionTitle(() => void mutate()), [mutate]);

  const pages = data ?? [];
  const last = pages.at(-1);

  return {
    sessions: pages.flatMap((page) => page.data),
    pagination: last?.pagination ?? null,
    hasMore: last?.pagination.hasMore ?? false,
    isLoading,
    isValidating,
    error: error ?? null,
    loadMore: () => setSize(size + 1),
    loadLess: () => setSize(1),
    refresh: mutate,
  };
}

export interface SessionResponse {
  success: boolean;
  data: Session;
  error: string | null;
  message: string;
}

export interface SessionQuery {
  sessionId: string;
}

const fetchSession = (key: string) => api<SessionResponse>(key);

export function sessionKey({ sessionId }: SessionQuery) {
  return `/api/v1/sessions/${sessionId}`;
}

export function useSession(query: SessionQuery) {
  const key = sessionKey(query);
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    SessionResponse,
    ApiError
  >(key, fetchSession);

  return {
    session: data?.data,
    isLoading,
    isValidating,
    error: error ?? null,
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
    send: (prompt: string, config: ConversationConfig) =>
      startSessionStream(sessionId, prompt, config),
    stop: () => stopSession(sessionId),
  };
}
