import type { ChatTurn } from "./types";

export interface ChatMessage {
  id: string;
  /** Position in the conversation; see seq.ts. */
  seq: number;
  role: "user" | "assistant";
  content: string;
  status: "streaming" | "done" | "error";
  error?: string;
}

/**
 * Converts the visible conversation into turns for the API. Failed or empty
 * assistant replies are dropped, and the user messages around them are merged
 * so roles still alternate as the API requires.
 */
export function toApiTurns(messages: ChatMessage[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const m of messages) {
    if (m.role === "assistant" && (m.status === "error" || !m.content.trim())) continue;
    const prev = turns.at(-1);
    if (prev?.role === m.role) {
      prev.content += `\n\n${m.content}`;
    } else {
      turns.push({ role: m.role, content: m.content });
    }
  }
  return turns;
}
