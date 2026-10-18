import type { ChatMessage } from "../lib/chat";
import { Markdown } from "./Markdown";
import { Spinner } from "./Spinner";

export function ChatMessageView({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl bg-panel px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="text-[15px]">
      {message.content && <Markdown text={message.content} />}
      {message.status === "streaming" && !message.content && <Spinner label="Thinking…" />}
      {message.status === "error" && (
        <div className="mt-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {message.error}
        </div>
      )}
    </div>
  );
}
