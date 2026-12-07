export type Role = "user" | "assistant" | "system" | "tool";
export type Content = string;

export interface ChatMessage {
  role: Role;
  content: Content;
  tool_call_id?: string;
}

export class Message {
  public readonly role: Role;
  public readonly content: Content;
  public readonly tool_call_id?: string;

  constructor(chat: ChatMessage) {
    this.role = chat.role;
    this.content = chat.content;
    this.tool_call_id = chat.tool_call_id;
  }
}
