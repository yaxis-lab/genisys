export type Role = "user" | "assistant" | "system" | "tool";
export type Content = string;

export interface ChatMessage {
  role: Role;
  content: Content;
  toolCallId?: string;
  name?: string;
}

export class Message {
  public readonly role: Role;
  public readonly content: Content;
  public readonly toolCallId?: string;
  public readonly name?: string;

  constructor(chat: ChatMessage) {
    this.role = chat.role;
    this.content = chat.content;
    this.toolCallId = chat.toolCallId;
    this.name = chat.name;
  }
}
