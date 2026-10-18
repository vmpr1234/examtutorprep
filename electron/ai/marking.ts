import type Anthropic from "@anthropic-ai/sdk";
import { computeScore, formatMarks, guessRoleFromName, normaliseQuestions } from "../../src/lib/marking";
import {
  classifyOutputSchema,
  extractOutputSchema,
  markOutputSchema,
  summaryOutputSchema,
  type MarkOutput,
} from "../../src/lib/schemas";
import type { DocRole, ExamQuestion, ExamSummary, MarkResult } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import type { ImageData } from "../images";
import { userMessageWithDocs } from "./content";
import { UserFacingError } from "./errors";
import {
  CLASSIFY_SYSTEM_PROMPT,
  EXTRACT_SYSTEM_PROMPT,
  HINT_SYSTEM_PROMPT,
  MARK_SYSTEM_PROMPT,
  SUMMARY_SYSTEM_PROMPT,
} from "./prompts";
import { structuredCall, textCall } from "./structured";

/** Guesses each document's role. Documents the model skips fall back to a name-based guess. */
export async function classifyDocuments(docs: ParsedDoc[]): Promise<{ docId: string; role: DocRole }[]> {
  const list = docs.map((d, i) => `${i + 1}. ${d.meta.name}`).join("\n");
  const output = await structuredCall(classifyOutputSchema, {
    task: "classify",
    system: CLASSIFY_SYSTEM_PROMPT,
    messages: [userMessageWithDocs(docs, `The documents above, in order, are:\n${list}\n\nGive the role of each.`)],
  });
  const roles = new Map(output.documents.map((d) => [d.number, d.role]));
  return docs.map((d, i) => ({ docId: d.meta.id, role: roles.get(i + 1) ?? guessRoleFromName(d.meta.name) }));
}

/** Reads each exam paper (in the given order) and returns one combined question list. */
export async function extractQuestions(examDocs: ParsedDoc[], guideDocs: ParsedDoc[]): Promise<ExamQuestion[]> {
  const guideNote = guideDocs.length
    ? `The marking guide${guideDocs.length > 1 ? "s are" : " is"}: ${guideDocs.map((d) => `"${d.meta.name}"`).join(", ")}.`
    : "No marking guide is attached, so write your own criteria and model solutions.";

  // Papers are independent, so read them in parallel.
  const outputs = await Promise.all(
    examDocs.map((exam) =>
      structuredCall(extractOutputSchema, {
        task: "extract",
        system: EXTRACT_SYSTEM_PROMPT,
        messages: [
          userMessageWithDocs(
            [exam, ...guideDocs],
            `The exam paper is "${exam.meta.name}". ${guideNote}\n\nList the questions in the exam paper.`,
          ),
        ],
      }),
    ),
  );

  const taken = new Set<string>();
  const questions = outputs.flatMap((output, i) => {
    if (output.questions.length === 0) {
      throw new UserFacingError(`No questions were found in "${examDocs[i].meta.name}". Is it an exam paper?`);
    }
    return normaliseQuestions(output, examDocs[i].meta.id, i + 1, taken);
  });
  return questions;
}

function questionBlock(question: ExamQuestion): string {
  const criteria = question.criteria
    .map((c, i) => `${i + 1}. ${c.description} (${formatMarks(c.marks)} mark${c.marks === 1 ? "" : "s"})`)
    .join("\n");
  return [
    `Question ${question.id} (${formatMarks(question.marks)} marks):`,
    `<question>\n${question.text}\n</question>`,
    `Marking criteria:\n${criteria}`,
    `Model solution (for reference; accept valid alternatives):\n<model_solution>\n${question.modelSolution}\n</model_solution>`,
  ].join("\n\n");
}

/** Marks one answer. Returns the model's judgement per criterion; marks are totalled by the caller. */
export async function markAnswer(
  question: ExamQuestion,
  userAnswer: string,
  attachments: ImageData[],
  contextDocs: ParsedDoc[],
): Promise<MarkOutput> {
  const message = userMessageWithDocs(contextDocs, questionBlock(question));
  const content = message.content as Anthropic.Beta.BetaContentBlockParam[];
  for (const image of attachments) {
    content.push({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } });
  }
  const imageNote = attachments.length
    ? `\n\nThe student also attached ${attachments.length} image${attachments.length > 1 ? "s" : ""} of their working, shown above.`
    : "";
  content.push({
    type: "text",
    text: `<student_answer>\n${userAnswer.trim() || "(no typed answer)"}\n</student_answer>${imageNote}\n\nMark this answer against the criteria.`,
  });

  return structuredCall(markOutputSchema, { task: "mark", system: MARK_SYSTEM_PROMPT, messages: [message] });
}

export async function giveHint(
  question: ExamQuestion,
  draft: string,
  previousHints: string[],
  contextDocs: ParsedDoc[],
): Promise<string> {
  const parts = [questionBlock(question)];
  if (previousHints.length) parts.push(`Hints already given:\n${previousHints.map((h) => `- ${h}`).join("\n")}`);
  if (draft.trim()) parts.push(`The student's work so far:\n<student_work>\n${draft.trim()}\n</student_work>`);
  parts.push("Give the student their next hint.");

  return textCall({
    task: "hint",
    system: HINT_SYSTEM_PROMPT,
    messages: [userMessageWithDocs(contextDocs, parts.join("\n\n"))],
  });
}

/** Totals are computed in code; the model writes the overview and study suggestions. */
export async function summariseResults(
  questions: ExamQuestion[],
  results: Record<string, MarkResult>,
  notesDocs: ParsedDoc[],
): Promise<ExamSummary> {
  const score = computeScore(questions, results);
  const lines = questions.map((q) => {
    const r = results[q.uid];
    const outcome = r ? `${r.verdict}, ${formatMarks(r.marksAwarded)}/${formatMarks(q.marks)}` : `not attempted, 0/${formatMarks(q.marks)}`;
    const notes = [r?.hintUsed ? "used a hint" : "", r && r.attempts > 1 ? `${r.attempts} attempts` : ""].filter(Boolean);
    const wrong = r?.whatWentWrong ? ` Issue: ${r.whatWentWrong}` : "";
    return `- Q${q.id} [${q.topic}]: ${outcome}${notes.length ? ` (${notes.join(", ")})` : ""}.${wrong}`;
  });
  const topics = score.weakTopics.map((t) => `- ${t.topic}: lost ${formatMarks(t.marksLost)} of ${formatMarks(t.available)} marks`);

  const prompt = [
    `Score: ${formatMarks(score.marksAwarded)} / ${formatMarks(score.totalMarks)} (${score.percentage}%)`,
    `Results by question:\n${lines.join("\n")}`,
    `Topics to revise:\n${topics.length ? topics.join("\n") : "(none: full marks)"}`,
    notesDocs.length ? "The student's study notes are attached above." : "No study notes are attached.",
  ].join("\n\n");

  const output = await structuredCall(summaryOutputSchema, {
    task: "summarise",
    system: SUMMARY_SYSTEM_PROMPT,
    messages: [userMessageWithDocs(notesDocs, prompt)],
  });

  const suggestions = new Map(output.suggestions.map((s) => [s.topic.trim().toLowerCase(), s.suggestion.trim()]));
  return {
    totalMarks: score.totalMarks,
    marksAwarded: score.marksAwarded,
    percentage: score.percentage,
    overview: output.overview.trim(),
    topicsToRevise: score.weakTopics.map((t) => ({
      topic: t.topic,
      marksLost: t.marksLost,
      suggestion: suggestions.get(t.topic.toLowerCase()) || `Review ${t.topic} and practise similar questions.`,
    })),
  };
}
