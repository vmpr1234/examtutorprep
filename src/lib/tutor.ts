// Pure logic for Tutor Prep: the lesson log, the calendar, teaching materials and marking a student's work.
// Kept free of React and Electron so it can be tested on its own.

import type { MarkWorkOutput, Material } from "./schemas";

const roundHalf = (n: number) => Math.round(n * 2) / 2;
const marksLabel = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/* ---------- Lesson log ---------- */

export interface LogEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  topics: string;
  wentWell: string;
  needsWork: string;
  homework: string;
  /** What to do next session. */
  nextSteps: string;
  /** Lesson files and sheets uploaded for this lesson (ids of uploaded documents). */
  fileIds?: string[];
}

/** Newest lesson first. Ties keep the order they were added in. */
export function sortLog(entries: LogEntry[]): LogEntry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.date === b.e.date ? b.i - a.i : a.e.date < b.e.date ? 1 : -1))
    .map(({ e }) => e);
}

/** The recent lessons as short text, so the AI can pitch materials at the right spot. */
export function logForAi(entries: LogEntry[], limit = 5): string {
  return sortLog(entries)
    .slice(0, limit)
    .map((e) =>
      [
        `${e.date}: ${e.topics || "lesson"}`,
        e.wentWell && `  Went well: ${e.wentWell}`,
        e.needsWork && `  Needs work: ${e.needsWork}`,
        e.nextSteps && `  Next: ${e.nextSteps}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");
}

export function logToMarkdown(student: string, entries: LogEntry[]): string {
  const lines = [`# Lesson log: ${student}`, ""];
  for (const e of sortLog(entries)) {
    lines.push(`## ${e.date}`);
    if (e.topics) lines.push(`- Topics: ${e.topics}`);
    if (e.wentWell) lines.push(`- Went well: ${e.wentWell}`);
    if (e.needsWork) lines.push(`- Needs work: ${e.needsWork}`);
    if (e.homework) lines.push(`- Homework: ${e.homework}`);
    if (e.nextSteps) lines.push(`- Next session: ${e.nextSteps}`);
    lines.push("");
  }
  return lines.join("\n");
}

/* ---------- Calendar ---------- */

export interface CalendarLesson {
  id: string;
  /** Undefined for a lesson that isn't tied to a student. */
  studentId?: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24 hour. */
  time: string;
  minutes: number;
  topic: string;
}

export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A date from YYYY-MM-DD at local midnight (new Date("2026-11-27") would be UTC and can slip a day). */
export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export interface DayCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

/** The weeks of a month, Monday first, padded with days of the neighbouring months. `month` is 0-11. */
export function monthGrid(year: number, month: number): DayCell[][] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  const weeks: DayCell[][] = [];
  for (let w = 0; w < 6; w++) {
    const week: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      week.push({ iso: isoDate(date), day: date.getDate(), inMonth: date.getMonth() === month });
    }
    // Drop a trailing week that is entirely the next month.
    if (w >= 4 && week.every((c) => !c.inMonth)) break;
    weeks.push(week);
  }
  return weeks;
}

/** Lessons grouped by date, each day in time order. */
export function lessonsByDay(lessons: CalendarLesson[]): Map<string, CalendarLesson[]> {
  const byDay = new Map<string, CalendarLesson[]>();
  for (const l of lessons) byDay.set(l.date, [...(byDay.get(l.date) ?? []), l]);
  for (const [day, list] of byDay) byDay.set(day, list.toSorted((a, b) => a.time.localeCompare(b.time)));
  return byDay;
}

export const endTime = (time: string, minutes: number): string => {
  const [h, m] = time.split(":").map(Number);
  const total = ((h || 0) * 60 + (m || 0) + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** The next lessons from `today` on, soonest first. */
export const upcoming = (lessons: CalendarLesson[], today: string, limit = 5): CalendarLesson[] =>
  lessons
    .filter((l) => l.date >= today)
    .toSorted((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, limit);

/* ---------- Materials ---------- */

export type MaterialLevel = "support" | "standard" | "stretch";

export interface MaterialSet {
  id: string;
  createdAt: number;
  kind: "worksheet" | "quiz";
  topic: string;
  level: MaterialLevel;
  standard: Material;
  support?: Material;
  stretch?: Material;
}

/** Tidies model output: trims text, drops blank questions, keeps marks sensible. */
export function cleanMaterial(material: Material): Material {
  return {
    title: material.title.trim() || "Untitled",
    instructions: material.instructions.trim(),
    questions: material.questions
      .filter((q) => q.text.trim())
      .map((q) => ({
        text: q.text.trim(),
        marks: Math.min(20, Math.max(1, Math.round(q.marks) || 1)),
        answer: q.answer.trim(),
        working: q.working.trim(),
      })),
  };
}

export const materialMarks = (m: Material): number => m.questions.reduce((n, q) => n + q.marks, 0);

/** The sheet as Markdown. Without answers it's what the student gets; with them it's the tutor's copy. */
export function materialToMarkdown(m: Material, withAnswers: boolean, label?: string): string {
  const lines = [`# ${m.title}${label ? ` (${label})` : ""}`, ""];
  if (m.instructions) lines.push(m.instructions, "");
  lines.push(`Total: ${materialMarks(m)} marks`, "");
  m.questions.forEach((q, i) => lines.push(`${i + 1}. ${q.text} [${q.marks} ${q.marks === 1 ? "mark" : "marks"}]`, ""));
  if (withAnswers) {
    lines.push("---", "", "## Answers", "");
    m.questions.forEach((q, i) => {
      lines.push(`${i + 1}. ${q.answer}`);
      if (q.working) lines.push(`   Working: ${q.working}`);
    });
  }
  return lines.join("\n");
}

/* ---------- Marking a student's work ---------- */

export type Verdict = "correct" | "partial" | "incorrect";

export interface MarkedItem {
  id: string;
  label: string;
  studentAnswer: string;
  marksAwarded: number;
  marksAvailable: number;
  feedback: string;
}

export interface MarkedWork {
  id: string;
  createdAt: number;
  docName: string;
  subject: string;
  overview: string;
  items: MarkedItem[];
  strengths: string;
  nextSteps: string;
}

/** Marks never go below 0 or above what's available, in half marks. */
export function clampMarks(awarded: number, available: number): number {
  return roundHalf(Math.min(Math.max(0, awarded || 0), Math.max(0, available)));
}

export function verdictOf(item: Pick<MarkedItem, "marksAwarded" | "marksAvailable">): Verdict {
  if (item.marksAwarded >= item.marksAvailable) return "correct";
  return item.marksAwarded <= 0 ? "incorrect" : "partial";
}

export function markedTotals(items: Pick<MarkedItem, "marksAwarded" | "marksAvailable">[]) {
  const awarded = roundHalf(items.reduce((n, i) => n + i.marksAwarded, 0));
  const available = roundHalf(items.reduce((n, i) => n + i.marksAvailable, 0));
  return { awarded, available, percentage: available > 0 ? Math.round((awarded / available) * 100) : 0 };
}

/** Turns the model's marking into the app's own, with every total and limit applied here rather than trusted. */
export function normaliseMarked(
  output: MarkWorkOutput,
  meta: { docName: string; subject: string },
  newId: () => string,
): MarkedWork {
  return {
    id: newId(),
    createdAt: Date.now(),
    docName: meta.docName,
    subject: meta.subject.trim(),
    overview: output.overview.trim(),
    strengths: output.strengths.trim(),
    nextSteps: output.nextSteps.trim(),
    items: output.items.map((i) => {
      const available = roundHalf(Math.max(0, i.marksAvailable || 0));
      return {
        id: newId(),
        label: i.label.trim(),
        studentAnswer: i.studentAnswer.trim(),
        marksAvailable: available,
        marksAwarded: clampMarks(i.marksAwarded, available),
        feedback: i.feedback.trim(),
      };
    }),
  };
}

export function markedToMarkdown(w: MarkedWork, student: string): string {
  const t = markedTotals(w.items);
  const lines = [
    `# Feedback: ${w.docName}`,
    "",
    `Student: ${student}${w.subject ? ` | Subject: ${w.subject}` : ""}`,
    `Score: ${marksLabel(t.awarded)} / ${marksLabel(t.available)} (${t.percentage}%)`,
    "",
  ];
  if (w.strengths) lines.push("## What went well", w.strengths, "");
  lines.push("## Question by question", "");
  for (const i of w.items) {
    lines.push(`### ${i.label}: ${marksLabel(i.marksAwarded)} / ${marksLabel(i.marksAvailable)}`);
    if (i.feedback) lines.push(i.feedback);
    lines.push("");
  }
  if (w.nextSteps) lines.push("## Next steps", w.nextSteps);
  return lines.join("\n");
}

export { marksLabel };
