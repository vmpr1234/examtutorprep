// Core data types shared by the main process and the renderer.

export type DocRole = "exam" | "guide" | "notes";

export type DocType = "pdf" | "docx" | "txt" | "md" | "image";

export interface UploadedDoc {
  id: string;
  name: string;
  type: DocType;
  role?: DocRole;
  pages?: number;
}

export interface ExamQuestion {
  /** Unique within a session, even when two papers both have a "3b". */
  uid: string;
  id: string; // e.g. "3b"
  sourceDocId: string;
  text: string;
  marks: number;
  marksEstimated: boolean;
  topic: string;
  criteria: { description: string; marks: number }[];
  modelSolution: string;
}

export type Verdict = "correct" | "partial" | "incorrect" | "skipped";

export interface MarkResult {
  /** The question's uid. */
  questionId: string;
  verdict: Verdict;
  marksAwarded: number;
  /** marks = marks awarded for the criterion, out of available. */
  criteria: { description: string; met: boolean; marks: number; available: number }[];
  whatWentWell: string;
  whatWentWrong: string;
  attempts: number;
  hintUsed: boolean;
}

export interface ExamSummary {
  totalMarks: number;
  marksAwarded: number;
  percentage: number;
  overview: string;
  topicsToRevise: { topic: string; marksLost: number; suggestion: string }[];
}

/** A single conversation turn as sent to the main process. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
