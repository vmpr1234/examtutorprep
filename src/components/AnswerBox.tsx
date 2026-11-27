import type { KeyboardEvent } from "react";
import { useMarking } from "../store/marking";
import { CloseIcon, ImageIcon } from "./icons";
import { Markdown } from "./Markdown";

/** The answer input for the current question (separate from the chat box). */
export function AnswerBox() {
  const { draft, hintLoading, setDraftText, attachImages, removeAttachment, submit, skip, hint } = useMarking();
  const canSubmit = draft.text.trim().length > 0 || draft.attachments.length > 0;
  const hasMath = /\$|\\\(|\\\[/.test(draft.text);

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Answers are often multi-line, so plain Enter is a new line.
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (canSubmit) void submit();
    }
  }

  return (
    <div className="rounded-2xl border-2 border-accent/40 bg-surface shadow-sm">
      <label htmlFor="answer" className="eyebrow block px-4 pt-3 text-accent">
        Your answer
      </label>
      <textarea
        id="answer"
        autoFocus
        value={draft.text}
        onChange={(e) => setDraftText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={4}
        placeholder="Write your answer and working. Use $...$ for maths, e.g. $x^2 + 3x = 0$."
        className="block max-h-80 min-h-24 w-full field-sizing-content resize-none bg-transparent px-4 py-2 font-mono text-sm leading-6 outline-none placeholder:font-sans placeholder:text-muted"
      />

      {hasMath && (
        <div className="mx-4 mb-2 rounded-lg bg-panel px-3 py-2 text-sm">
          <div className="mb-1 text-xs text-muted">Preview</div>
          <Markdown text={draft.text} />
        </div>
      )}

      {draft.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {draft.attachments.map((a) => (
            <div key={a.id} className="group relative">
              <img
                src={a.previewUrl}
                alt={a.name}
                title={a.name}
                className="size-16 rounded-lg border border-line object-cover"
              />
              <button
                type="button"
                onClick={() => removeAttachment(a.id)}
                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-canvas"
                aria-label={`Remove ${a.name}`}
              >
                <CloseIcon width={12} height={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-line px-3 py-2.5">
        <button
          type="button"
          onClick={() => void attachImages()}
          className="btn-ghost flex items-center gap-1.5 text-muted hover:text-ink"
          title="Attach a photo of handwritten working"
        >
          <ImageIcon width={16} height={16} />
          Attach image
        </button>
        <span className="ml-auto hidden text-xs text-muted md:inline">Ctrl+Enter to submit</span>
        <button type="button" onClick={() => void hint()} disabled={hintLoading} className="btn-ghost">
          {hintLoading ? "Thinking…" : "Hint"}
        </button>
        <button type="button" onClick={skip} className="btn-ghost">
          Skip
        </button>
        <button type="button" onClick={() => void submit()} disabled={!canSubmit} className="btn-primary">
          Submit answer
        </button>
      </div>
    </div>
  );
}
