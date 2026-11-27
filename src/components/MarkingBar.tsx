import { canFinish, currentQuestion, questionOpen } from "../lib/markingSession";
import { useMarking } from "../store/marking";

/** Badge, progress and Finish exam button shown above the conversation in Marking Mode. */
export function MarkingBar({ onFinish }: { onFinish(): void }) {
  const session = useMarking((s) => s.session);
  if (!session) return null;

  // "Q3b · 4 of 12 done"
  const question = questionOpen(session) ? currentQuestion(session) : undefined;
  const progress =
    session.questions.length > 0
      ? `${question ? `Q${question.id} · ` : ""}${Object.keys(session.results).length} of ${session.questions.length} done`
      : undefined;

  return (
    <div className="flex items-center gap-3 border-b border-line bg-panel/50 px-6 py-2">
      <span className="rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-contrast">Marking Mode</span>
      {progress && <span className="text-sm text-muted">{progress}</span>}
      {session.phase !== "done" && (
        <button
          type="button"
          onClick={onFinish}
          disabled={!canFinish(session)}
          title={session.phase === "marking" ? "Wait for this answer to be marked" : undefined}
          className="btn-outline ml-auto"
        >
          Finish exam
        </button>
      )}
    </div>
  );
}
