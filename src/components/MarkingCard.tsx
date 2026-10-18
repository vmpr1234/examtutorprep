import { formatMarks } from "../lib/marking";
import type { ExamQuestion, MarkResult } from "../lib/types";
import { Markdown } from "./Markdown";
import { VerdictBadge } from "./VerdictBadge";

/** The marked result for one attempt at a question. */
export function MarkingCard({ question, result }: { question: ExamQuestion; result: MarkResult }) {
  return (
    <section className="rounded-2xl border border-line bg-raised shadow-sm" aria-label={`Marking for question ${question.id}`}>
      <header className="flex items-center gap-3 border-b border-line px-5 py-3">
        <h3 className="text-sm font-semibold">Marking · Q{question.id}</h3>
        <VerdictBadge result={result} />
        <span className="ml-auto text-lg font-semibold tabular-nums">
          {formatMarks(result.marksAwarded)} / {formatMarks(question.marks)}
        </span>
      </header>

      <div className="space-y-4 px-5 py-4">
        <ul className="space-y-1.5" aria-label="Marking criteria">
          {result.criteria.map((c, i) => {
            const status = c.met ? "met" : c.marks > 0 ? "partial" : "missed";
            return (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    status === "met"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : status === "partial"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-red-500/15 text-red-700 dark:text-red-300"
                  }`}
                  aria-label={status}
                >
                  {status === "met" ? "✓" : status === "partial" ? "~" : "✗"}
                </span>
                <Markdown text={c.description} compact className="flex-1" />
                <span className="shrink-0 text-muted tabular-nums">
                  {formatMarks(c.marks)}/{formatMarks(c.available)}
                </span>
              </li>
            );
          })}
        </ul>

        {(result.whatWentWell || result.whatWentWrong) && (
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            {result.whatWentWell && (
              <div>
                <div className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">What went well</div>
                <Markdown text={result.whatWentWell} compact className="leading-relaxed" />
              </div>
            )}
            {result.whatWentWrong && (
              <div>
                <div className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">What to improve</div>
                <Markdown text={result.whatWentWrong} compact className="leading-relaxed" />
              </div>
            )}
          </div>
        )}

        <details className="group rounded-xl border border-line">
          <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-accent select-none">
            <span className="group-open:hidden">Show worked solution</span>
            <span className="hidden group-open:inline">Hide worked solution</span>
          </summary>
          <div className="border-t border-line px-4 py-3 text-sm">
            <Markdown text={question.modelSolution} />
          </div>
        </details>
      </div>
    </section>
  );
}
