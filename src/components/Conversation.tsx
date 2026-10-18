import { useEffect, useRef } from "react";
import type { ChatMessage } from "../lib/chat";
import type { FeedEntry } from "../store/marking";
import { ChatMessageView } from "./ChatMessageView";
import { MarkingFeedItem } from "./MarkingFeedItem";
import { MarkingLivePanel } from "./MarkingLivePanel";

const SUGGESTIONS = [
  "Give me 5 practice questions on chapter 3.",
  "Explain question 4b.",
  "Quiz me on the topics in these notes.",
];

type Item = { kind: "chat"; seq: number; message: ChatMessage } | { kind: "marking"; seq: number; entry: FeedEntry };

interface Props {
  messages: ChatMessage[];
  feed: FeedEntry[];
  markingActive: boolean;
  /** Changes whenever the live Marking Mode panel does, to keep it scrolled into view. */
  livePanelKey: string;
  hasDocuments: boolean;
  onSuggestion(text: string): void;
  onExitMarking(): void;
}

export function Conversation(props: Props) {
  const { messages, feed, markingActive, livePanelKey, hasDocuments, onSuggestion, onExitMarking } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Follow new content unless the student has scrolled up to read.
  useEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, feed, livePanelKey]);

  function onScroll() {
    const el = scroller.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  const items: Item[] = [
    ...messages.map((message): Item => ({ kind: "chat", seq: message.seq, message })),
    ...feed.map((entry): Item => ({ kind: "marking", seq: entry.seq, entry })),
  ].sort((a, b) => a.seq - b.seq);
  const latestResultsSeq = feed.findLast((e) => e.kind === "results")?.seq;

  return (
    <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        {items.length === 0 && !markingActive ? (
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
            {items.map((item) =>
              item.kind === "chat" ? (
                <ChatMessageView key={`c${item.seq}`} message={item.message} />
              ) : (
                <MarkingFeedItem
                  key={`m${item.seq}`}
                  entry={item.entry}
                  isLatestResults={item.seq === latestResultsSeq}
                  onExit={onExitMarking}
                />
              ),
            )}
            {markingActive && <MarkingLivePanel />}
          </div>
        )}
      </div>
    </div>
  );
}
