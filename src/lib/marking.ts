// Pure helpers that turn model output into trustworthy results. The model
// judges each criterion; marks, totals and verdicts are computed here.

import type { ExtractOutput, MarkOutput } from "./schemas";
import type { DocRole, ExamQuestion, ExamSummary, MarkResult, Verdict } from "./types";

/** Instant role guess from a file name, used until the AI's guess arrives (or if it fails). */
export function guessRoleFromName(name: string): DocRole {
  const n = name.toLowerCase();
  if (/mark\s*scheme|marking|answer|solution|memo|\bms\b|[_-]ms[_.-]|key/.test(n)) return "guide";
  if (/notes?\b|summary|revision|chapter|textbook|slides|lecture/.test(n)) return "notes";
  return "exam";
}

/** Rounds to the nearest half mark, the finest granularity exams use. */
export function roundMarks(n: number): number {
  return Math.round(n * 2) / 2;
}

/**
 * Converts extracted questions into ExamQuestions: unique uids, sane marks,
 * and criteria that always add up to the question's marks.
 */
export function normaliseQuestions(
  output: ExtractOutput,
  sourceDocId: string,
  paperNumber: number,
  takenUids: Set<string>,
): ExamQuestion[] {
  return output.questions.map((q) => {
    let criteria = q.criteria
      .filter((c) => c.description.trim())
      .map((c) => ({ description: c.description.trim(), marks: roundMarks(Math.max(0, c.marks)) }))
      .filter((c) => c.marks > 0);
    let marks = roundMarks(Math.max(0, q.marks));
    let marksEstimated = q.marksEstimated;

    if (criteria.length === 0) {
      marks = marks || 1;
      criteria = [{ description: "Correct answer with valid working", marks }];
    } else {
      const sum = criteria.reduce((s, c) => s + c.marks, 0);
      const largest = criteria.reduce((a, b) => (b.marks > a.marks ? b : a));
      const diff = marks - sum;
      if (diff !== 0 && !marksEstimated && marks > 0 && largest.marks + diff >= 0.5) {
        // The paper's printed total wins: absorb the difference in the biggest criterion.
        largest.marks += diff;
      } else if (diff !== 0) {
        // Otherwise the criteria are the more detailed breakdown; trust them.
        marksEstimated ||= marks === 0;
        marks = sum;
      }
    }

    const id = q.id.trim().replace(/^q(uestion)?\s*/i, "") || "?";
    let uid = `${paperNumber}:${id}`;
    for (let n = 2; takenUids.has(uid); n++) uid = `${paperNumber}:${id}#${n}`;
    takenUids.add(uid);

    return {
      uid,
      id,
      sourceDocId,
      text: q.text.trim(),
      marks,
      marksEstimated,
      topic: q.topic.trim() || "General",
      criteria,
      modelSolution: q.modelSolution.trim(),
    };
  });
}

export function verdictFor(awarded: number, available: number): Exclude<Verdict, "skipped"> {
  if (available > 0 && awarded >= available) return "correct";
  if (awarded <= 0) return "incorrect";
  return "partial";
}

export function toMarkResult(
  question: ExamQuestion,
  output: MarkOutput,
  previous: MarkResult | undefined,
  hintUsed: boolean,
): MarkResult {
  const awardedByNumber = new Map(output.criteria.map((c) => [c.number, c.marksAwarded]));
  const criteria = question.criteria.map((c, i) => {
    const marks = roundMarks(Math.min(c.marks, Math.max(0, awardedByNumber.get(i + 1) ?? 0)));
    return { description: c.description, met: marks >= c.marks, marks, available: c.marks };
  });
  const marksAwarded = criteria.reduce((s, c) => s + c.marks, 0);
  return {
    questionId: question.uid,
    verdict: verdictFor(marksAwarded, question.marks),
    marksAwarded,
    criteria,
    whatWentWell: output.whatWentWell.trim(),
    whatWentWrong: output.whatWentWrong.trim(),
    attempts: (previous?.attempts ?? 0) + 1,
    hintUsed: hintUsed || Boolean(previous?.hintUsed),
  };
}

export function skippedResult(question: ExamQuestion, hintUsed: boolean): MarkResult {
  return {
    questionId: question.uid,
    verdict: "skipped",
    marksAwarded: 0,
    criteria: question.criteria.map((c) => ({ ...c, met: false, marks: 0, available: c.marks })),
    whatWentWell: "",
    whatWentWrong: "",
    attempts: 0,
    hintUsed,
  };
}

export interface TopicStat {
  topic: string;
  available: number;
  awarded: number;
  marksLost: number;
}

export interface Score {
  totalMarks: number;
  marksAwarded: number;
  percentage: number;
  /** Topics where marks were lost, weakest (most marks lost) first. */
  weakTopics: TopicStat[];
}

/** Unanswered questions count as 0 marks. */
export function computeScore(questions: ExamQuestion[], results: Record<string, MarkResult>): Score {
  const topics = new Map<string, TopicStat>();
  let totalMarks = 0;
  let marksAwarded = 0;

  for (const q of questions) {
    const awarded = results[q.uid]?.marksAwarded ?? 0;
    totalMarks += q.marks;
    marksAwarded += awarded;
    const key = q.topic.toLowerCase();
    const stat = topics.get(key) ?? { topic: q.topic, available: 0, awarded: 0, marksLost: 0 };
    stat.available += q.marks;
    stat.awarded += awarded;
    stat.marksLost = stat.available - stat.awarded;
    topics.set(key, stat);
  }

  const weakTopics = [...topics.values()]
    .filter((t) => t.marksLost > 0)
    .sort((a, b) => b.marksLost - a.marksLost || a.awarded / a.available - b.awarded / b.available);

  return {
    totalMarks,
    marksAwarded,
    percentage: totalMarks > 0 ? Math.round((marksAwarded / totalMarks) * 100) : 0,
    weakTopics,
  };
}

/** Builds the results summary. Totals come from `score`; the AI only supplies the overview and per-topic advice. */
export function toSummary(score: Score, overview: string, suggestions = new Map<string, string>()): ExamSummary {
  return {
    totalMarks: score.totalMarks,
    marksAwarded: score.marksAwarded,
    percentage: score.percentage,
    overview,
    topicsToRevise: score.weakTopics.map((t) => ({
      topic: t.topic,
      marksLost: t.marksLost,
      suggestion: suggestions.get(t.topic.toLowerCase()) || `Review ${t.topic} and practise similar questions.`,
    })),
  };
}

/** Finds a question from what the student typed: "3b", "Q3b", "question 3 b". */
export function findQuestionIndex(questions: ExamQuestion[], typed: string): number {
  const norm = (s: string) => s.toLowerCase().replace(/^q(uestion)?/, "").replace(/[\s.()]/g, "");
  const target = norm(typed.trim());
  if (!target) return -1;
  const exact = questions.findIndex((q) => norm(q.id) === target);
  if (exact >= 0) return exact;
  // "3" starts at the first part of question 3 (e.g. 3a).
  return questions.findIndex((q) => norm(q.id).startsWith(target) && !/\d/.test(norm(q.id)[target.length] ?? ""));
}

export function formatMarks(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
