import type { Message } from "@/chat";

export interface Context {}
export function buildContext(
  system?: string,
  user?: string,
  preference?: string,
  sessionHistory: Message[] = [],
) {
  
}
