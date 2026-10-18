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
  round: "main" | "earlier" | "retry";
  phase: Phase;
}

export function createSession(
  id: string,
  docs: { exams: UploadedDoc[]; guides: UploadedDoc[]; notes: UploadedDoc[] },
): Session {
  return {
    id,
    ...docs,
    questions: [],
    results: {},
    hints: {},
    queue: [],
    position: 0,
    startIndex: 0,
    round: "main",
    phase: "preparing",
  };
}

export function withQuestions(session: Session, questions: ExamQuestion[]): Session {
  return { ...session, questions, phase: "choosingStart" };
}

export function startAt(session: Session, index: number): Session {
  const start = Math.min(Math.max(0, index), session.questions.length - 1);
  return {
    ...session,
    queue: session.questions.slice(start).map((q) => q.uid),
    position: 0,
    startIndex: start,
    round: "main",
    phase: "answering",
  };
}

export function currentQuestion(session: Session): ExamQuestion | undefined {
  const uid = session.queue[session.position];
  return session.questions.find((q) => q.uid === uid);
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

export function tryAgain(session: Session): Session {
  return { ...session, phase: "answering" };
}

/** Moves to the next question in the round, or to the end-of-round step. */
export function advance(session: Session): Session {
  const position = session.position + 1;
  if (position < session.queue.length) return { ...session, position, phase: "answering" };
  const earlier = unattemptedBefore(session, session.startIndex);
  if (session.round === "main" && earlier.length > 0) return { ...session, position, phase: "endOfPaper" };
  return { ...session, position, phase: "summarising" };
}

export function goBackToEarlier(session: Session): Session {
  const queue = unattemptedBefore(session, session.startIndex);
  return { ...session, queue, position: 0, round: "earlier", phase: queue.length ? "answering" : "summarising" };
}

/** Questions to redo: anything not fully correct, including skipped and unanswered ones. */
export function questionsToRetry(session: Session): string[] {
  return session.questions.filter((q) => session.results[q.uid]?.verdict !== "correct").map((q) => q.uid);
}

export function retryIncorrect(session: Session): Session {
  const queue = questionsToRetry(session);
  return { ...session, queue, position: 0, round: "retry", phase: queue.length ? "answering" : "done" };
}

export function finish(session: Session): Session {
  return { ...session, phase: "summarising" };
}

export function done(session: Session): Session {
  return { ...session, phase: "done" };
}

function unattemptedBefore(session: Session, index: number): string[] {
  return session.questions
    .slice(0, index)
    .filter((q) => !session.results[q.uid])
    .map((q) => q.uid);
}
