import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpIcon, PaperclipIcon, StopIcon } from "./icons";

const LINE_HEIGHT_PX = 24;
const MAX_LINES = 8;

interface Props {
  busy: boolean;
  onSend(text: string): void;
  onStop(): void;
  onAttach(): void;
  /** Text to place in the box, e.g. from a suggestion chip. */
  draft?: { text: string };
  placeholder?: string;
}

export function MessageBox({ busy, onSend, onStop, onAttach, draft, placeholder = "Ask about your documents…" }: Props) {
  const [text, setText] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (!draft) return;
    setText(draft.text);
    textarea.current?.focus();
  }, [draft]);

  // Grow with the content up to MAX_LINES, then scroll.
  useLayoutEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, LINE_HEIGHT_PX * MAX_LINES)}px`;
  }, [text]);

  const canSend = text.trim().length > 0 && !busy;

  function submit() {
    if (!canSend) return;
    onSend(text);
    setText("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.06)] focus-within:border-muted/50 dark:shadow-[0_2px_12px_rgba(0,0,0,0.3)]">
      <textarea
        ref={textarea}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder={placeholder}
        aria-label="Message"
        className="block w-full resize-none bg-transparent px-4 pt-4 pb-1 text-[15px] leading-6 outline-none placeholder:text-muted"
        style={{ maxHeight: LINE_HEIGHT_PX * MAX_LINES }}
      />
      <div className="flex items-center justify-between px-2.5 pb-2.5">
        <button
          type="button"
          onClick={onAttach}
          className="rounded-lg p-2 text-muted hover:bg-panel hover:text-ink"
          aria-label="Attach documents"
          title="Attach documents"
        >
          <PaperclipIcon />
        </button>
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            className="flex size-9 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-85"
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
            className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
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
