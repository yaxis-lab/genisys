import { useSyncExternalStore } from "react";
import {
  getSessionState,
  startSessionStream,
  stopSession,
  subscribeSession,
} from "@/lib/session-stream";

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
