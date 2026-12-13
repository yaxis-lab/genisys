export type Role = "user" | "assistant" | "system" | "tool";
export type Content = string;

export interface ChatMessage {
  role: Role;
  content: Content;
  name?: string | null;
  toolCallId?: string | null;
  toolName?: string | null;
  toolArgs?: string | null;
  toolResult?: string | null;
  timestamp?: string | null;
}

export class Message {
  public readonly role: Role;
  public readonly content: Content;
  public readonly name?: string | null;
  public readonly toolCallId?: string | null;
  public readonly toolName?: string | null;
  public readonly toolArgs?: string | null;
  public readonly toolResult?: string | null;
  public readonly timestamp?: string | null;

  constructor(chat: ChatMessage) {
    this.role = chat.role;
    this.content = chat.content;
    this.name = chat.name;
    this.toolCallId = chat.toolCallId;
    this.toolName = chat.toolName;
    this.toolArgs = chat.toolArgs;
    this.toolResult = chat.toolResult;
    this.timestamp = chat.timestamp;
  }
}
