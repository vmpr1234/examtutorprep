import { formatMarks } from "../lib/marking";
import type { ExamQuestion, ExamSummary, MarkResult } from "../lib/types";
import { Markdown } from "./Markdown";
import { VerdictBadge } from "./VerdictBadge";

interface Props {
  title: string;
  summary: ExamSummary;
  questions: ExamQuestion[];
  results: Record<string, MarkResult>;
  /** Only the latest results of the active session get action buttons. */
  actions?: {
    canRetry: boolean;
    onRetry(): void;
    onExport(): void;
    onExit(): void;
  };
}

export function ResultsView({ title, summary, questions, results, actions }: Props) {
  return (
    <section className="rounded-2xl border border-line bg-raised shadow-sm" aria-label="Exam results">
      <header className="border-b border-line px-6 py-5">
        <div className="text-xs font-semibold tracking-wider text-muted uppercase">Results</div>
        <div className="mt-0.5 truncate text-sm text-muted" title={title}>
          {title}
        </div>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-3xl font-semibold tabular-nums">
            {formatMarks(summary.marksAwarded)} / {formatMarks(summary.totalMarks)}
          </span>
          <span className="text-xl text-muted tabular-nums">({summary.percentage}%)</span>
        </div>
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-panel"
          role="progressbar"
          aria-valuenow={summary.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${summary.percentage}%` }} />
        </div>
      </header>

      <div className="space-y-6 px-6 py-5">
        <div>
          <h4 className="mb-1.5 text-sm font-semibold">Summary</h4>
          <Markdown text={summary.overview} compact className="text-sm leading-relaxed" />
        </div>

        {summary.topicsToRevise.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-semibold">Topics to revise</h4>
            <ol className="space-y-2">
              {summary.topicsToRevise.map((t, i) => (
                <li key={t.topic} className="flex gap-3 text-sm">
                  <span className="w-5 shrink-0 text-muted tabular-nums">{i + 1}.</span>
                  <div className="flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium">{t.topic}</span>
                      <span className="text-xs text-danger tabular-nums">−{formatMarks(t.marksLost)} marks</span>
                    </div>
                    <Markdown text={t.suggestion} compact className="text-muted" />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div>
          <h4 className="mb-2 text-sm font-semibold">Question by question</h4>
          <div className="divide-y divide-line rounded-xl border border-line">
            {questions.map((q) => {
              const r = results[q.uid];
              const tags = [r?.hintUsed ? "Hint used" : "", r && r.attempts > 1 ? `${r.attempts} attempts` : ""].filter(
                Boolean,
              );
              const hasDetail = Boolean(r?.whatWentWell || r?.whatWentWrong);
              return (
                <details key={q.uid} className="group">
                  <summary
                    className={`flex list-none items-center gap-3 px-4 py-2.5 text-sm select-none ${hasDetail ? "cursor-pointer" : ""}`}
                  >
                    <span className="w-14 font-medium">Q{q.id}</span>
                    <VerdictBadge result={r} />
                    {tags.map((t) => (
                      <span key={t} className="text-xs text-muted">
                        {t}
                      </span>
                    ))}
                    <span className="ml-auto tabular-nums">
                      {formatMarks(r?.marksAwarded ?? 0)} / {formatMarks(q.marks)}
                    </span>
                  </summary>
                  {hasDetail && (
                    <div className="space-y-1.5 px-4 pb-3 pl-[4.5rem] text-sm">
                      {r?.whatWentWell && <Markdown text={`**Right:** ${r.whatWentWell}`} compact />}
                      {r?.whatWentWrong && <Markdown text={`**Wrong:** ${r.whatWentWrong}`} compact />}
                    </div>
                  )}
                </details>
              );
            })}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={actions.onRetry}
              disabled={!actions.canRetry}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Retry incorrect questions
            </button>
            <button
              type="button"
              onClick={actions.onExport}
              className="rounded-xl border border-line px-4 py-2 text-sm hover:border-accent hover:text-accent"
            >
              Export results
            </button>
            <button
              type="button"
              onClick={actions.onExit}
              className="rounded-xl border border-line px-4 py-2 text-sm hover:border-accent hover:text-accent"
            >
              Exit Marking Mode
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
