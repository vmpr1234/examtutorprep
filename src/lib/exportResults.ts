import { formatMarks } from "./marking";
import type { ExamQuestion, ExamSummary, MarkResult } from "./types";

const VERDICT_LABELS: Record<MarkResult["verdict"], string> = {
  correct: "Correct",
  partial: "Partially correct",
  incorrect: "Incorrect",
  skipped: "Skipped",
};

export function verdictLabel(result: MarkResult | undefined): string {
  return result ? VERDICT_LABELS[result.verdict] : "Not attempted";
}

/** Renders a results report as Markdown for the Export button. */
export function resultsToMarkdown(
  title: string,
  summary: ExamSummary,
  questions: ExamQuestion[],
  results: Record<string, MarkResult>,
  date = new Date(),
): string {
  const lines: string[] = [
    `# Exam results: ${title}`,
    "",
    `*${date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}*`,
    "",
    `**Score: ${formatMarks(summary.marksAwarded)} / ${formatMarks(summary.totalMarks)} (${summary.percentage}%)**`,
    "",
    "## Summary",
    "",
    summary.overview,
    "",
  ];

  if (summary.topicsToRevise.length > 0) {
    lines.push("## Topics to revise", "");
    summary.topicsToRevise.forEach((t, i) => {
      lines.push(`${i + 1}. **${t.topic}** (${formatMarks(t.marksLost)} marks lost): ${t.suggestion}`);
    });
    lines.push("");
  }

  lines.push("## Question by question", "");
  for (const q of questions) {
    const r = results[q.uid];
    lines.push(`### Q${q.id}: ${formatMarks(r?.marksAwarded ?? 0)} / ${formatMarks(q.marks)} (${verdictLabel(r)})`, "");
    const notes = [r?.attempts && r.attempts > 1 ? `${r.attempts} attempts` : "", r?.hintUsed ? "hint used" : ""]
      .filter(Boolean)
      .join(", ");
    if (notes) lines.push(`*${notes}*`, "");
    if (r?.whatWentWell) lines.push(`- **What went well:** ${r.whatWentWell}`);
    if (r?.whatWentWrong) lines.push(`- **What went wrong:** ${r.whatWentWrong}`);
    if (r?.whatWentWell || r?.whatWentWrong) lines.push("");
  }

  return lines.join("\n");
}
