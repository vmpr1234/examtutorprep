import { useMarking } from "../store/marking";
import { useMarkingProgress } from "./MarkingLivePanel";

/** Badge and Finish exam button shown above the conversation in Marking Mode. */
export function MarkingBar({ onFinish }: { onFinish(): void }) {
  const phase = useMarking((s) => s.session?.phase);
  const progress = useMarkingProgress();
  const canFinish = phase === "choosingStart" || phase === "answering" || phase === "marked" || phase === "endOfPaper";

  return (
    <div className="flex items-center gap-3 border-b border-line bg-panel/50 px-6 py-2">
      <span className="rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-contrast">Marking Mode</span>
      {progress && <span className="text-sm text-muted">{progress}</span>}
      {phase !== "done" && (
        <button
          type="button"
          onClick={onFinish}
          disabled={!canFinish}
          title={phase === "marking" ? "Wait for this answer to be marked" : undefined}
          className="ml-auto rounded-lg border border-line px-3 py-1 text-sm hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          Finish exam
        </button>
      )}
    </div>
  );
}
