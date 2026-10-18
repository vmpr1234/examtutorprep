import { useEffect, useRef } from "react";
import type { ChatMessage } from "../lib/chat";
import { ChatMessageView } from "./ChatMessageView";

const SUGGESTIONS = [
  "Give me 5 practice questions on chapter 3.",
  "Explain question 4b.",
  "Quiz me on the topics in these notes.",
];

interface Props {
  messages: ChatMessage[];
  hasDocuments: boolean;
  onSuggestion(text: string): void;
}

export function Conversation({ messages, hasDocuments, onSuggestion }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Follow the streaming reply unless the student has scrolled up to read.
  useEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = scroller.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  return (
    <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        {messages.length === 0 ? (
          <div className="mt-[12vh] text-center">
            <h1 className="text-2xl font-semibold">What are we revising today?</h1>
            <p className="mt-2 text-muted">
              {hasDocuments
                ? "Ask anything about your documents, or try one of these:"
                : "Upload your past papers or notes, then ask anything about them."}
            </p>
            {hasDocuments && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSuggestion(s)}
                    className="rounded-full border border-line bg-raised px-3.5 py-1.5 text-sm hover:border-accent hover:text-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m) => (
              <ChatMessageView key={m.id} message={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
