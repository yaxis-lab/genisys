export interface ModelRecord {
  id: string;
  name: string;
  modelId: string;
  organization: string | null;
  active: boolean | null;
}

export interface PageInfo {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export type Content = {
  success: boolean;
  data: string | null;
  error: string | null;
};

export interface ConversationMessage {
  id: string;
  sessionId: string;
  conversationId: string;
  role: string;
  content: Content;
  toolCallId: string | null;
  toolName: string | null;
  toolArgs: string | null;
  toolStatus: string | null;
  createdAt: number;
}
