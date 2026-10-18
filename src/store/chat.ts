import { create } from "zustand";
import { toApiTurns, type ChatMessage } from "../lib/chat";
import type { ChatEvent } from "../lib/ipc";
import { nextSeq } from "../lib/seq";
import { useDocuments } from "./documents";
import { useMarking } from "./marking";

interface ChatState {
  messages: ChatMessage[];
  /** Request id of the reply currently streaming, if any. */
  activeRequestId?: string;
  send(text: string): Promise<void>;
  cancel(): void;
  handleEvent(event: ChatEvent): void;
}

export const useChat = create<ChatState>((set, get) => {
  function updateReply(id: string, update: (m: ChatMessage) => ChatMessage) {
    set({ messages: get().messages.map((m) => (m.id === id ? update(m) : m)) });
  }

  return {
    messages: [],

    async send(text) {
      if (get().activeRequestId || !text.trim()) return;
      const requestId = crypto.randomUUID();
      const user: ChatMessage = { id: crypto.randomUUID(), seq: nextSeq(), role: "user", content: text, status: "done" };
      const history = [...get().messages, user];
      set({
        messages: [...history, { id: requestId, seq: nextSeq(), role: "assistant", content: "", status: "streaming" }],
        activeRequestId: requestId,
      });
      try {
        await window.api.chat.send({
          requestId,
          docIds: useDocuments.getState().docs.map((d) => d.id),
          turns: toApiTurns(history),
          currentQuestionId: useMarking.getState().openQuestionId(),
        });
      } catch {
        get().handleEvent({ requestId, kind: "error", message: "The message couldn't be sent. Try again." });
      }
    },

    cancel() {
      const id = get().activeRequestId;
      if (id) window.api.chat.cancel(id);
    },

    // The reply message shares its id with the request.
    handleEvent(event) {
      switch (event.kind) {
        case "delta":
          updateReply(event.requestId, (m) => ({ ...m, content: m.content + event.text }));
          break;
        case "done":
          updateReply(event.requestId, (m) => ({ ...m, status: "done" }));
          set({ activeRequestId: undefined });
          break;
        case "error":
          updateReply(event.requestId, (m) => ({ ...m, status: "error", error: event.message }));
          set({ activeRequestId: undefined });
          break;
      }
    },
  };
});
