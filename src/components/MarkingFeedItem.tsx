import type { Entry } from "../store/feed";
import { Markdown } from "./Markdown";
import { MarkingCard } from "./MarkingCard";
import { QuestionCard } from "./QuestionCard";
import { QuestionListPanel } from "./QuestionListPanel";
import { ResultsView } from "./ResultsView";

/** One Marking Mode entry in the conversation. */
export function MarkingFeedItem({ entry }: { entry: Exclude<Entry, { kind: "chat" }> }) {
  switch (entry.kind) {
    case "notice":
      return (
        <div className="flex justify-center">
          <p className="rounded-full bg-panel px-4 py-1.5 text-center text-sm text-muted">{entry.text}</p>
        </div>
      );
    case "questionList":
      return <QuestionListPanel questions={entry.questions} paperNames={entry.paperNames} />;
    case "question":
      return <QuestionCard question={entry.question} paperName={entry.paperName} attempt={entry.attempt} />;
    case "answer":
      return (
        <div className="flex justify-end">
          <div className="max-w-[80%] rounded-2xl bg-panel px-4 py-2.5">
            <div className="eyebrow mb-1 text-muted">Your answer</div>
            {entry.text.trim() && <Markdown text={entry.text} className="text-[15px]" />}
            {entry.images.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {entry.images.map((img) => (
                  <img
                    key={img.id}
                    src={img.previewUrl}
                    alt={img.name}
                    title={img.name}
                    className="max-h-40 rounded-lg border border-line"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      );
    case "hint":
      return (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <div className="eyebrow mb-1 text-amber-700 dark:text-amber-300">Hint</div>
          <Markdown text={entry.text} className="text-sm" />
        </div>
      );
    case "mark":
      return <MarkingCard question={entry.question} result={entry.result} />;
    case "results":
      return (
        <ResultsView title={entry.title} summary={entry.summary} questions={entry.questions} results={entry.results} />
      );
  }
}
