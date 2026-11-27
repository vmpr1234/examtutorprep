import { useEffect, useRef } from "react";
import { SECTIONS } from "../lib/sections";
import { useChat } from "../store/chat";
import { useSectionDocs } from "../store/documents";
import { useFeed } from "../store/feed";
import { useMarking } from "../store/marking";
import { useProfile } from "../store/profile";
import { useSection } from "../store/section";
import { useStudents } from "../store/students";
import { useWorkspaceKey } from "../store/workspace";
import { ChatMessageView } from "./ChatMessageView";
import { MarkingFeedItem } from "./MarkingFeedItem";
import { MarkingLivePanel } from "./MarkingLivePanel";

const NO_ENTRIES: never[] = [];

export function Conversation() {
  const section = useSection((s) => s.section);
  const key = useWorkspaceKey();
  const feed = useFeed((s) => s.feeds[key] ?? NO_ENTRIES);
  const studentName = useStudents((s) => (section === "lesson" ? s.students.find((x) => x.id === s.activeId)?.name : undefined));
  // Marking Mode lives in Exam Prep only.
  const session = useMarking((s) => (section === "exam" ? s.session : undefined));
  const hasDocuments = useSectionDocs().length > 0;
  const name = useProfile((s) => s.name);
  const { title, subtitle, suggestions } = SECTIONS[section];
  const setDraft = useChat((s) => s.setDraft);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Follow new content (including the live Marking Mode panel changing) unless the student has scrolled up to read.
  useEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [feed, session?.phase, session?.position, key]);

  function onScroll() {
    const el = scroller.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  return (
    <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        {feed.length === 0 && !session ? (
          <div className="mt-[12vh] text-center">
            <h1 className="text-2xl font-semibold">{title(name.trim())}</h1>
            {studentName && <p className="mt-1 text-sm font-medium text-accent">Working on {studentName}</p>}
            <p className="mt-2 text-muted">{subtitle(hasDocuments)}</p>
            {hasDocuments && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setDraft(s)}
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
            {feed.map((entry) =>
              entry.kind === "chat" ? (
                <ChatMessageView key={entry.id} message={entry} />
              ) : (
                <MarkingFeedItem key={entry.id} entry={entry} />
              ),
            )}
            {session && <MarkingLivePanel />}
          </div>
        )}
      </div>
    </div>
  );
}
