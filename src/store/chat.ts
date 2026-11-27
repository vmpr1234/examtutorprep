import { create } from "zustand";
import { toApiTurns } from "../lib/chat";
import type { ChatEvent } from "../lib/ipc";
import { docsFor, useDocuments } from "./documents";
import { useFeed, type ChatEntry } from "./feed";
import { useMarking } from "./marking";
import { useProfile } from "./profile";
import { useSection } from "./section";
import { studentName, useStudents } from "./students";
import { currentWorkspaceKey } from "./workspace";

interface ChatState {
  /** Text in the message box. */
  draft: string;
  /** Request id of the reply currently streaming, if any. */
  activeRequestId?: string;
  setDraft(text: string): void;
  send(text: string): Promise<void>;
  cancel(): void;
  handleEvent(event: ChatEvent): void;
}

export const useChat = create<ChatState>((set, get) => {
  function updateReply(id: string, change: (reply: ChatEntry) => ChatEntry) {
    useFeed.getState().update(id, (e) => (e.kind === "chat" ? change(e) : e));
  }

  return {
    draft: "",
    setDraft: (draft) => set({ draft }),

    async send(text) {
      if (get().activeRequestId || !text.trim()) return;
      const { push } = useFeed.getState();
      const section = useSection.getState().section;
      const key = currentWorkspaceKey();
      const studentId = section === "lesson" ? useStudents.getState().activeId : undefined;
      const requestId = crypto.randomUUID();
      push(key, { kind: "chat", role: "user", content: text, status: "done" });
      // The reply message shares its id with the request.
      push(key, { kind: "chat", role: "assistant", content: "", status: "streaming" }, requestId);
      set({ activeRequestId: requestId, draft: "" });
      try {
        await window.api.chat.send({
          requestId,
          docIds: docsFor(useDocuments.getState().docs, section, studentId).map((d) => d.id),
          turns: toApiTurns((useFeed.getState().feeds[key] ?? []).flatMap((e) => (e.kind === "chat" ? [e] : []))),
          currentQuestionId: section === "exam" ? useMarking.getState().openQuestionId() : undefined,
          section,
          focus: useProfile.getState().focus[section],
          context: [
            studentId ? `This conversation is only about the student ${studentName(studentId)}. Use nothing about any other student.` : "",
            useProfile.getState().context[key] ?? "",
          ]
            .filter(Boolean)
            .join("\n"),
        });
      } catch {
        get().handleEvent({ requestId, kind: "error", message: "The message couldn't be sent. Try again." });
      }
    },

    cancel() {
      const id = get().activeRequestId;
      if (id) window.api.chat.cancel(id);
    },

    handleEvent(event) {
      if (event.kind === "delta") {
        updateReply(event.requestId, (m) => ({ ...m, content: m.content + event.text }));
        return;
      }
      updateReply(event.requestId, (m) =>
        event.kind === "error" ? { ...m, status: "error", error: event.message } : { ...m, status: "done" },
      );
      set({ activeRequestId: undefined });
    },
  };
});
