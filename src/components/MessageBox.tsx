import { useEffect, useRef, type KeyboardEvent } from "react";
import { SECTIONS } from "../lib/sections";
import { useChat } from "../store/chat";
import { useDocuments } from "../store/documents";
import { useMarking } from "../store/marking";
import { useSection } from "../store/section";
import { useSettings } from "../store/settings";
import { ArrowUpIcon, PaperclipIcon, StopIcon } from "./icons";

export function MessageBox() {
  const { draft, setDraft, send, cancel, activeRequestId } = useChat();
  const { hasApiKey, openDialog } = useSettings();
  const pickAndUpload = useDocuments((s) => s.pickAndUpload);
  const section = useSection((s) => s.section);
  const markingActive = useMarking((s) => s.session !== undefined) && section === "exam";
  const textarea = useRef<HTMLTextAreaElement>(null);

  // A suggestion chip fills the box: put the cursor there.
  useEffect(() => {
    if (draft) textarea.current?.focus();
  }, [draft]);

  const busy = Boolean(activeRequestId);
  const canSend = draft.trim().length > 0 && !busy;

  function submit() {
    if (!canSend) return;
    if (!hasApiKey) return openDialog();
    void send(draft);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="border border-line bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.06)] focus-within:border-muted/50 dark:shadow-[0_2px_12px_rgba(0,0,0,0.3)]">
      <textarea
        ref={textarea}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder={markingActive ? "Ask a side question… (this won't submit an answer)" : SECTIONS[section].placeholder}
        aria-label="Message"
        // Grows with the content up to 8 lines (8 × 1.5rem), then scrolls.
        className="block max-h-48 w-full field-sizing-content resize-none bg-transparent px-4 pt-4 pb-1 text-[15px] leading-6 outline-none placeholder:text-muted"
      />
      <div className="flex items-center justify-between px-2.5 pb-2.5">
        <button
          type="button"
          onClick={() => void pickAndUpload(section)}
          className="p-2 text-muted hover:bg-panel hover:text-ink"
          aria-label="Attach documents"
          title="Attach documents"
        >
          <PaperclipIcon />
        </button>
        {busy ? (
          <button
            type="button"
            onClick={cancel}
            className="flex size-9 items-center justify-center bg-ink text-canvas hover:opacity-85"
            aria-label="Stop response"
            title="Stop"
          >
            <StopIcon />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            className="flex size-9 items-center justify-center bg-accent text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Send message"
            title="Send"
          >
            <ArrowUpIcon />
          </button>
        )}
      </div>
    </div>
  );
}
