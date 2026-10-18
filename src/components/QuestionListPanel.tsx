import { formatMarks } from "../lib/marking";
import type { ExamQuestion } from "../lib/types";
import { marksLabel } from "./QuestionCard";

interface Props {
  questions: ExamQuestion[];
  paperNames: Record<string, string>;
}

/** Compact, collapsible list of the extracted questions. */
export function QuestionListPanel({ questions, paperNames }: Props) {
  const total = questions.reduce((s, q) => s + q.marks, 0);
  const papers = [...new Set(questions.map((q) => q.sourceDocId))];

  return (
    <details open className="group rounded-2xl border border-line bg-raised shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 select-none">
        <span className="text-sm font-semibold">
          {questions.length} questions · {formatMarks(total)} marks
        </span>
        <span className="ml-auto text-xs text-muted">
          <span className="group-open:hidden">Show</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="max-h-72 overflow-y-auto border-t border-line px-5 py-2">
        {papers.map((paperId) => (
          <div key={paperId} className="py-1">
            {papers.length > 1 && (
              <div className="pt-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">
                {paperNames[paperId]}
              </div>
            )}
            <table className="w-full text-sm">
              <tbody>
                {questions
                  .filter((q) => q.sourceDocId === paperId)
                  .map((q) => (
                    <tr key={q.uid} className="border-b border-line/60 last:border-0">
                      <td className="w-16 py-1.5 font-medium">Q{q.id}</td>
                      <td className="py-1.5 text-muted">{q.topic}</td>
                      <td className="py-1.5 text-right text-muted tabular-nums">{marksLabel(q)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </details>
  );
}
