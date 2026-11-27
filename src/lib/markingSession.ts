// The Marking Mode session as a pure state machine. The store wraps these
// transitions with AI calls; keeping them pure makes them easy to test.

import type { ExamQuestion, MarkResult, UploadedDoc } from "./types";

export type Phase =
  | "preparing" // reading the paper(s) and extracting questions
  | "choosingStart"
  | "answering"
  | "marking"
  | "marked"
  | "endOfPaper" // started partway through: offer the earlier questions
  | "summarising"
  | "done";

export interface Session {
  id: string;
  exams: UploadedDoc[];
  guides: UploadedDoc[];
  notes: UploadedDoc[];
  questions: ExamQuestion[];
  /** Latest result per question uid; only the latest attempt counts. */
  results: Record<string, MarkResult>;
  /** Hints given so far, per question uid. */
  hints: Record<string, string[]>;
  /** Question uids to work through in this round, and where we are in it. */
  queue: string[];
  position: number;
  /** Index the student chose to start from. */
  startIndex: number;
  phase: Phase;
}

export type Selection = Pick<Session, "exams" | "guides" | "notes">;

export function createSession(id: string, docs: Selection): Session {
  return { id, ...docs, questions: [], results: {}, hints: {}, queue: [], position: 0, startIndex: 0, phase: "preparing" };
}

export function startAt(session: Session, index: number): Session {
  return {
    ...session,
    queue: session.questions.slice(index).map((q) => q.uid),
    position: 0,
    startIndex: index,
    phase: "answering",
  };
}

export function currentQuestion(session: Session): ExamQuestion | undefined {
  const uid = session.queue[session.position];
  return session.questions.find((q) => q.uid === uid);
}

/** The student can still finish the exam from here (not mid-marking, summarising or done). */
export function canFinish(session: Session): boolean {
  return ["choosingStart", "answering", "marked", "endOfPaper"].includes(session.phase);
}

/** A question is on screen, so side questions in chat must not give its answer away. */
export function questionOpen(session: Session): boolean {
  return ["answering", "marking", "marked"].includes(session.phase);
}

export function recordMark(session: Session, result: MarkResult): Session {
  return { ...session, results: { ...session.results, [result.questionId]: result }, phase: "marked" };
}

export function recordHint(session: Session, uid: string, hint: string): Session {
  return { ...session, hints: { ...session.hints, [uid]: [...(session.hints[uid] ?? []), hint] } };
}

export function hintUsed(session: Session, uid: string): boolean {
  return (session.hints[uid]?.length ?? 0) > 0;
}

/** Skipping keeps any earlier attempt's result; otherwise the question scores 0. */
export function skip(session: Session, skipped: MarkResult): Session {
  const results = session.results[skipped.questionId]
    ? session.results
    : { ...session.results, [skipped.questionId]: skipped };
  return advance({ ...session, results });
}

/** Moves to the next question in the round, or to the end-of-round step. */
export function advance(session: Session): Session {
  const position = session.position + 1;
  if (position < session.queue.length) return { ...session, position, phase: "answering" };
  return { ...session, position, phase: unattemptedBefore(session).length > 0 ? "endOfPaper" : "summarising" };
}

export function goBackToEarlier(session: Session): Session {
  return { ...session, queue: unattemptedBefore(session), position: 0, phase: "answering" };
}

/** Questions to redo: anything not fully correct, including skipped and unanswered ones. */
export function questionsToRetry(session: Session): string[] {
  return session.questions.filter((q) => session.results[q.uid]?.verdict !== "correct").map((q) => q.uid);
}

export function retryIncorrect(session: Session): Session {
  return { ...session, queue: questionsToRetry(session), position: 0, phase: "answering" };
}

/** Questions before the starting point that were never answered or skipped. */
function unattemptedBefore(session: Session): string[] {
  return session.questions
    .slice(0, session.startIndex)
    .filter((q) => !session.results[q.uid])
    .map((q) => q.uid);
}
