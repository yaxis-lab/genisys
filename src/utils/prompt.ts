import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Message } from "@/chat";

function systemPrompt() {
  try {
    return readFileSync(join(process.cwd(), "SOUL.md"), "utf8").trim();
  } catch {
    return "";
  }
}

export function withSystemPrompt(messages: Message[]) {
  const prompt = systemPrompt();

  if (prompt === "" || messages[0]?.role === "system") {
    return messages;
  }

  return [new Message({ role: "system", content: prompt }), ...messages];
}
