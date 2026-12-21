export interface ModelRecord {
  id: string;
  name: string;
  modelId: string;
  organization: string | null;
  active: boolean | null;
}

export interface PageInfo {
  limit: number;
  page: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
}

export interface Session {
  id: string;
  name: string;
  archived: boolean;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export type Content = {
  success: boolean;
  data: unknown;
  error: string | null;
};

export interface ConversationMessage {
  id: string;
  sessionId: string;
  conversationId: string;
  role: string;
  content: Content;
  toolCallId: string | null;
  toolIcon: string | null;
  toolName: string | null;
  toolArgs: string | null;
  toolStatus: string | null;
  reasoningContent?: string | null;
  createdAt: number;
}
