import { formatMarks } from "../lib/marking";
import type { ExamQuestion } from "../lib/types";
import { Markdown } from "./Markdown";

export function marksLabel(q: ExamQuestion): string {
  return `${formatMarks(q.marks)} mark${q.marks === 1 ? "" : "s"}${q.marksEstimated ? " (estimated)" : ""}`;
}

interface Props {
  question: ExamQuestion;
  paperName?: string;
  attempt: number;
}

export function QuestionCard({ question, paperName, attempt }: Props) {
  return (
    <section className="rounded-2xl border border-line bg-raised shadow-sm" aria-label={`Question ${question.id}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3">
        <h3 className="text-base font-semibold">Question {question.id}</h3>
        <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent">
          {marksLabel(question)}
        </span>
        <span className="text-xs text-muted">{question.topic}</span>
        <span className="ml-auto flex gap-3 text-xs text-muted">
          {attempt > 1 && <span>Attempt {attempt}</span>}
          {paperName && <span className="max-w-48 truncate" title={paperName}>{paperName}</span>}
        </span>
      </header>
      <div className="px-5 py-4 text-[15px]">
        <Markdown text={question.text} />
      </div>
    </section>
  );
}
